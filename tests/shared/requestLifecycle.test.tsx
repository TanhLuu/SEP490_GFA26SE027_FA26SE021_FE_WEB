import { StrictMode, useCallback } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { apiRequest, registerAuthBridge } from '@/core/api/httpClient';
import { AppError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useResource } from '@/shared/hooks/useResource';

type Payload = { path: string };
function useAsyncRead(path: string) {
  const loader = useCallback(
    (signal: AbortSignal) => apiRequest<Payload>(path, { authenticated: true, signal }),
    [path],
  );
  return useAsyncResource(loader);
}
function useRemoteRead(path: string) {
  return useResource<Payload>(
    (signal) => apiRequest<Payload>(path, { authenticated: true, signal }),
    [path],
  );
}
const hooks = [
  { name: 'useAsyncResource', useRead: useAsyncRead },
  { name: 'useResource', useRead: useRemoteRead },
];
type Pending = { signal: AbortSignal; resolve: (value: Response) => void };
let requests: Pending[];
let fetchMock: ReturnType<typeof vi.fn>;
const response = (path: string) => new Response(JSON.stringify({ path }), { status: 200 });

beforeEach(() => {
  requests = [];
  registerAuthBridge({
    getAccessToken: () => 'isolated-client-fixture',
    refreshAccessToken: async () => null,
    onAuthenticationLost: vi.fn(),
  });
  // Deliberately allow an aborted transport to resolve: the hook must reject stale results too.
  fetchMock = vi.fn(
    (_url: string, options: RequestInit) =>
      new Promise<Response>((resolve) => {
        requests.push({ signal: options.signal as AbortSignal, resolve });
      }),
  );
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  registerAuthBridge(null);
  vi.unstubAllGlobals();
});

test.each(hooks)('WEB-REQUEST-001 $name sends one read under StrictMode', async ({ useRead }) => {
  const { result } = renderHook(() => useRead('/fixture/a'), { wrapper: StrictMode });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  expect(requests[0]?.signal.aborted).toBe(false);
  await act(async () => requests[0]?.resolve(response('a')));
  await waitFor(() => expect(result.current.data?.path).toBe('a'));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test.each(hooks)(
  'WEB-REQUEST-002 $name skips a read cleaned up before dispatch',
  async ({ useRead }) => {
    const { unmount } = renderHook(() => useRead('/fixture/a'), { wrapper: StrictMode });
    unmount();
    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchMock).not.toHaveBeenCalled();
  },
);

test.each(hooks)(
  'WEB-REQUEST-003 $name aborts the old query and ignores its late result',
  async ({ useRead }) => {
    const { result, rerender } = renderHook(({ path }) => useRead(path), {
      initialProps: { path: '/fixture/a' },
      wrapper: StrictMode,
    });
    await waitFor(() => expect(requests).toHaveLength(1));
    rerender({ path: '/fixture/b' });
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[0]?.signal.aborted).toBe(true);
    await act(async () => requests[1]?.resolve(response('b')));
    await waitFor(() => expect(result.current.data?.path).toBe('b'));
    await act(async () => requests[0]?.resolve(response('a')));
    expect(result.current.data?.path).toBe('b');
  },
);

test.each(hooks)(
  'WEB-REQUEST-004 $name still cancels an in-flight read on unmount',
  async ({ useRead }) => {
    const { unmount } = renderHook(() => useRead('/fixture/a'));
    await waitFor(() => expect(requests).toHaveLength(1));
    unmount();
    expect(requests[0]?.signal.aborted).toBe(true);
    await act(async () => requests[0]?.resolve(response('a')));
  },
);

test.each(hooks)(
  'WEB-REQUEST-005 $name does not dispatch after a cancelled auth wait',
  async ({ useRead }) => {
    let finishRefresh: ((token: string) => void) | undefined;
    const refresh = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          finishRefresh = resolve;
        }),
    );
    registerAuthBridge({
      getAccessToken: () => null,
      refreshAccessToken: refresh,
      onAuthenticationLost: vi.fn(),
    });
    const { unmount } = renderHook(() => useRead('/fixture/a'));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    unmount();
    await act(async () => finishRefresh?.('isolated-client-fixture'));
    expect(fetchMock).not.toHaveBeenCalled();
  },
);

test('WEB-REQUEST-006 a synchronous loader error becomes a recoverable resource error', async () => {
  const loader = vi.fn(() => {
    throw new AppError({ category: 'network' });
  });
  const { result } = renderHook(() => useAsyncResource(loader), { wrapper: StrictMode });
  await waitFor(() => expect(result.current.status).toBe('error'));
  expect(result.current.error?.category).toBe('network');
  expect(loader).toHaveBeenCalledTimes(1);
});

test('WEB-REQUEST-007 an explicit mutation still sends one POST then reloads once', async () => {
  fetchMock.mockImplementation(async (url: string) => response(url));
  const { result } = renderHook(() => useRemoteRead('/fixture/a'), { wrapper: StrictMode });
  await waitFor(() => expect(result.current.writable).toBe(true));
  await act(async () => {
    await result.current.mutate((context) =>
      apiRequest('/fixture/a', {
        method: 'POST',
        body: { value: 1 },
        authenticated: true,
        ...context,
      }),
    );
  });
  expect(fetchMock.mock.calls.map((call) => (call[1] as RequestInit).method)).toEqual([
    'GET',
    'POST',
    'GET',
  ]);
  expect(result.current.writable).toBe(true);
});

test('WEB-REQUEST-008 a new refreshKey reloads the same loader once and keeps the shown data', async () => {
  let call = 0;
  const loader = vi.fn(async () => ({ path: `load-${++call}` }));
  const { result, rerender } = renderHook(({ key }) => useAsyncResource(loader, key), {
    initialProps: { key: 'OPEN' },
  });
  await waitFor(() => expect(result.current.data).toEqual({ path: 'load-1' }));
  rerender({ key: 'CLOSED' });
  expect(result.current.data).toEqual({ path: 'load-1' });
  await waitFor(() => expect(result.current.data).toEqual({ path: 'load-2' }));
  rerender({ key: 'CLOSED' });
  expect(loader).toHaveBeenCalledTimes(2);
});

test.each([false, true])(
  'a new loader retains the last result only when keepPreviousData is %s',
  async (keepPreviousData) => {
    const { result, rerender } = renderHook(
      ({ path }) => {
        const loader = useCallback(
          (signal: AbortSignal) => apiRequest<Payload>(path, { authenticated: true, signal }),
          [path],
        );
        return useAsyncResource(loader, undefined, { keepPreviousData });
      },
      { initialProps: { path: '/fixture/a' }, wrapper: StrictMode },
    );
    await waitFor(() => expect(requests).toHaveLength(1));
    await act(async () => requests[0]?.resolve(response('a')));
    await waitFor(() => expect(result.current.data?.path).toBe('a'));

    rerender({ path: '/fixture/b' });
    expect(result.current.status).toBe('loading');
    expect(result.current.data).toEqual(keepPreviousData ? { path: 'a' } : null);
    await waitFor(() => expect(requests).toHaveLength(2));
    await act(async () => requests[1]?.resolve(response('b')));
    await waitFor(() => expect(result.current.data?.path).toBe('b'));
  },
);
