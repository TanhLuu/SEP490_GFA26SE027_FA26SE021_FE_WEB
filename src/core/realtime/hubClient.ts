import {
  HttpTransportType,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
  type HubConnection,
} from '@microsoft/signalr';
import { appConfig } from '@/core/config/env';
import { currentAccessToken, gatewayUrl } from '@/core/api';

/** Gateway WebSocket hub paths (gateway/ocelot.json "/<family>/hubs/{everything}" routes). */
export const HUBS = {
  b2bMessages: '/b2b-networking/hubs/b2b-messages',
  notifications: '/notification/hubs/notifications',
} as const;
export type HubPath = (typeof HUBS)[keyof typeof HUBS];

type Listener = (connected: boolean) => void;

/**
 * One shared connection per hub, opened on first use. The Gateway proxies hubs as WebSockets only,
 * so negotiation is skipped. Hub events carry metadata only; callers re-read data over REST.
 */
class SharedHub {
  private connection: HubConnection | null = null;
  private starting: Promise<boolean> | null = null;
  private readonly listeners = new Set<Listener>();
  private readonly resubscribers = new Set<() => void>();
  private readonly handlers = new Map<string, Set<(payload: unknown) => void>>();
  private generation = 0;

  constructor(private readonly path: HubPath) {}

  get connected(): boolean {
    return this.connection?.state === HubConnectionState.Connected;
  }

  private build(): HubConnection {
    const connection = new HubConnectionBuilder()
      .withUrl(gatewayUrl(this.path), {
        skipNegotiation: true,
        transport: HttpTransportType.WebSockets,
        accessTokenFactory: async () => (await currentAccessToken()) ?? '',
      })
      .withAutomaticReconnect([0, 2_000, 5_000, 10_000, 30_000])
      .configureLogging(LogLevel.None)
      .build();
    for (const [event, handlers] of this.handlers) {
      handlers.forEach((handler) => connection.on(event, handler));
    }
    connection.onreconnecting(() => {
      if (this.connection === connection) this.emit(false);
    });
    connection.onreconnected(() => {
      if (this.connection !== connection) return;
      this.emit(true);
      // Group membership is per connection: re-join after the server issues a new connection id.
      this.resubscribers.forEach((subscribe) => subscribe());
    });
    connection.onclose(() => {
      if (this.connection !== connection) return;
      this.connection = null;
      this.emit(false);
    });
    return connection;
  }

  private emit(connected: boolean) {
    this.listeners.forEach((listener) => listener(connected));
  }

  /** Starts the connection once; resolves false when realtime is unavailable (callers keep polling). */
  start(): Promise<boolean> {
    if (!appConfig.realtimeEnabled) return Promise.resolve(false);
    if (this.connected) return Promise.resolve(true);
    if (this.starting) return this.starting;
    // Claim the shared attempt before awaiting the token: several mounted listeners can start
    // together, but SignalR must only receive one start() call for the same connection.
    const attempt = this.connect(this.generation).finally(() => {
      if (this.starting === attempt) this.starting = null;
    });
    this.starting = attempt;
    return attempt;
  }

  private async connect(generation: number): Promise<boolean> {
    if (!(await currentAccessToken()) || generation !== this.generation) return false;
    if (this.connected) return true;
    // SignalR owns an in-progress automatic reconnect; don't start or discard that transport.
    if (this.connection && this.connection.state !== HubConnectionState.Disconnected) return false;
    this.connection ??= this.build();
    const connection = this.connection;
    try {
      await connection.start();
      if (this.connection !== connection || generation !== this.generation) return false;
      this.emit(true);
      return true;
    } catch {
      if (this.connection === connection) {
        this.connection = null;
        this.emit(false);
      }
      return false;
    }
  }

  on(event: string, handler: (payload: unknown) => void): () => void {
    let handlers = this.handlers.get(event);
    if (!handlers) {
      handlers = new Set();
      this.handlers.set(event, handlers);
    }
    handlers.add(handler);
    this.connection?.on(event, handler);
    return () => {
      handlers.delete(handler);
      if (handlers.size === 0) this.handlers.delete(event);
      this.connection?.off(event, handler);
    };
  }

  async invoke(method: string, ...args: unknown[]): Promise<void> {
    if (!this.connected || !this.connection) throw new Error('Realtime connection is unavailable.');
    await this.connection.invoke(method, ...args);
  }

  watch(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  addResubscriber(subscribe: () => void): () => void {
    this.resubscribers.add(subscribe);
    return () => this.resubscribers.delete(subscribe);
  }

  async stop(): Promise<void> {
    this.generation++;
    this.starting = null;
    const connection = this.connection;
    this.connection = null;
    this.emit(false);
    if (connection) await connection.stop().catch(() => undefined);
  }
}

const hubs = new Map<HubPath, SharedHub>();

export function sharedHub(path: HubPath): SharedHub {
  let hub = hubs.get(path);
  if (!hub) {
    hub = new SharedHub(path);
    hubs.set(path, hub);
  }
  return hub;
}

/** Closes every hub (sign-out). */
export async function stopAllHubs(): Promise<void> {
  await Promise.all([...hubs.values()].map((hub) => hub.stop()));
}
