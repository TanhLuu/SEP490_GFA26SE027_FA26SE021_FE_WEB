import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface TestConnection {
  state: string;
  start: ReturnType<typeof vi.fn>;
  invoke: ReturnType<typeof vi.fn>;
  emit(event: string, payload: unknown): void;
  interrupt(): void;
  reconnect(): void;
  close(): void;
}

const transport = vi.hoisted(() => ({
  connections: [] as TestConnection[],
  failedStarts: 0,
  failedJoins: 0,
  joinWait: null as Promise<void> | null,
  tokenWait: null as Promise<void> | null,
}));

vi.mock('@/app/config/env', () => ({ appConfig: { realtimeEnabled: true } }));
vi.mock('@/core/api', () => ({
  currentAccessToken: async () => {
    await transport.tokenWait;
    return 'test-token';
  },
  gatewayUrl: (path: string) => path,
}));
vi.mock('@microsoft/signalr', () => {
  class Connection implements TestConnection {
    state = 'Disconnected';
    handlers = new Map<string, Set<(payload: unknown) => void>>();
    onReconnecting = () => {};
    onReconnected = () => {};
    onClose = () => {};
    start = vi.fn(async () => {
      if (transport.failedStarts > 0) {
        transport.failedStarts--;
        throw new Error('Transport unavailable');
      }
      this.state = 'Connected';
    });
    invoke = vi.fn(async (method: string) => {
      if (method !== 'Subscribe') return;
      if (transport.failedJoins > 0) {
        transport.failedJoins--;
        throw new Error('Subscription rejected');
      }
      await transport.joinWait;
    });
    on(event: string, handler: (payload: unknown) => void) {
      const handlers = this.handlers.get(event) ?? new Set();
      handlers.add(handler);
      this.handlers.set(event, handlers);
    }
    off(event: string, handler: (payload: unknown) => void) {
      this.handlers.get(event)?.delete(handler);
    }
    emit(event: string, payload: unknown) {
      this.handlers.get(event)?.forEach((handler) => handler(payload));
    }
    onreconnecting(handler: () => void) {
      this.onReconnecting = handler;
    }
    onreconnected(handler: () => void) {
      this.onReconnected = handler;
    }
    onclose(handler: () => void) {
      this.onClose = handler;
    }
    interrupt() {
      this.state = 'Reconnecting';
      this.onReconnecting();
    }
    reconnect() {
      this.state = 'Connected';
      this.onReconnected();
    }
    close() {
      this.state = 'Disconnected';
      this.onClose();
    }
    async stop() {
      this.close();
    }
  }
  class HubConnectionBuilder {
    withUrl() {
      return this;
    }
    withAutomaticReconnect() {
      return this;
    }
    configureLogging() {
      return this;
    }
    build() {
      const connection = new Connection();
      transport.connections.push(connection);
      return connection;
    }
  }
  return {
    HubConnectionBuilder,
    HubConnectionState: { Connected: 'Connected', Disconnected: 'Disconnected' },
    HttpTransportType: { WebSockets: 1 },
    LogLevel: { None: 6 },
  };
});

import { HUBS, sharedHub, stopAllHubs } from '@/core/realtime/hubClient';
import { useHubEvent } from '@/core/realtime/useHubEvent';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const settle = () =>
  act(async () => {
    await Promise.resolve();
  });
function connectionAt(index = 0): TestConnection {
  const connection = transport.connections[index];
  if (!connection) throw new Error('Expected a realtime connection.');
  return connection;
}

function listen(handler = vi.fn()) {
  return renderHook(
    ({ id }) =>
      useHubEvent(
        HUBS.b2bMessages,
        'MessageSent',
        handler,
        {
          join: { method: 'Subscribe', args: [id] },
          leave: { method: 'Unsubscribe', args: [id] },
        },
        id,
      ),
    { initialProps: { id: 'conversation-a' } },
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  transport.connections = [];
  transport.failedStarts = 0;
  transport.failedJoins = 0;
  transport.joinWait = null;
  transport.tokenWait = null;
});
afterEach(async () => {
  cleanup();
  await stopAllHubs();
  vi.useRealTimers();
});

describe('realtime subscription recovery', () => {
  it('keeps polling enabled until the room join is acknowledged', async () => {
    const join = deferred();
    transport.joinWait = join.promise;
    const view = listen();
    await settle();
    expect(transport.connections[0]?.invoke).toHaveBeenCalledWith('Subscribe', 'conversation-a');
    expect(view.result.current).toBe(false);
    await act(async () => {
      join.resolve();
    });
    expect(view.result.current).toBe(true);
  });

  it('recovers from a rejected room join without reloading the page', async () => {
    transport.failedJoins = 1;
    const handler = vi.fn();
    const view = listen(handler);
    await settle();
    expect(view.result.current).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(view.result.current).toBe(true);
    const connection = connectionAt();
    expect(connection.invoke.mock.calls.filter(([method]) => method === 'Subscribe')).toHaveLength(
      2,
    );
    connection.emit('MessageSent', { conversationId: 'conversation-a' });
    expect(handler).toHaveBeenCalledOnce();
  });

  it('retains message listeners when the initial socket fails and is recreated', async () => {
    transport.failedStarts = 1;
    const handler = vi.fn();
    const view = listen(handler);
    await settle();
    expect(view.result.current).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(view.result.current).toBe(true);
    expect(transport.connections).toHaveLength(2);
    connectionAt(1).emit('MessageSent', { conversationId: 'conversation-a' });
    expect(handler).toHaveBeenCalledOnce();
  });

  it('rejoins after reconnect and recovers again after automatic reconnect gives up', async () => {
    const handler = vi.fn();
    const view = listen(handler);
    await settle();
    const connection = connectionAt();
    act(() => connection.interrupt());
    expect(view.result.current).toBe(false);
    await act(async () => connection.reconnect());
    expect(view.result.current).toBe(true);
    expect(connection.invoke.mock.calls.filter(([method]) => method === 'Subscribe')).toHaveLength(
      2,
    );
    act(() => connection.close());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(view.result.current).toBe(true);
    connectionAt(1).emit('MessageSent', {});
    expect(handler).toHaveBeenCalledOnce();
  });

  it('uses one transport start when subscribers request an asynchronous token together', async () => {
    const token = deferred();
    transport.tokenWait = token.promise;
    const hub = sharedHub(HUBS.b2bMessages);
    const first = hub.start();
    const second = hub.start();
    expect(second).toBe(first);
    token.resolve();
    expect(await first).toBe(true);
    expect(transport.connections).toHaveLength(1);
    expect(connectionAt().start).toHaveBeenCalledOnce();
  });

  it('leaves the old room when the conversation changes', async () => {
    const view = listen();
    await settle();
    view.rerender({ id: 'conversation-b' });
    await settle();
    const connection = connectionAt();
    expect(connection.invoke).toHaveBeenCalledWith('Unsubscribe', 'conversation-a');
    expect(connection.invoke).toHaveBeenCalledWith('Subscribe', 'conversation-b');
  });

  it('does not open a late authenticated socket after sign-out', async () => {
    const token = deferred();
    transport.tokenWait = token.promise;
    const started = sharedHub(HUBS.b2bMessages).start();
    await stopAllHubs();
    token.resolve();
    expect(await started).toBe(false);
    expect(transport.connections).toHaveLength(0);
  });
});
