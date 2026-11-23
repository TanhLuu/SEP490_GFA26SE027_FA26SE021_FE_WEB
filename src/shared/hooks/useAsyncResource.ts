import { useCallback, useEffect, useRef, useState } from 'react';
import { isAbortError, normalizeError, type AppError } from '@/core/errors';

export type ResourceState<T> =
  | { status: 'loading'; data: T | null; error: null }
  | { status: 'success'; data: T; error: null }
  | { status: 'error'; data: T | null; error: AppError };

/**
 * Loads data for a screen. Each load owns an AbortController, so unmounting (including React
 * StrictMode's development double-mount) cancels the request instead of setting stale state.
 * `reload` re-runs the loader keeping the previous data visible; `setData` applies a local result
 * returned by a mutation without another round trip.
 *
 * The loader must be referentially stable (module function, API method or `useCallback`). A new
 * loader identity (for example a different route parameter) starts a fresh load and drops the data
 * of the previous resource so it is never shown under the new one. Filtered lists may opt into
 * `keepPreviousData` to keep their rows visible until the next result arrives.
 *
 * `refreshKey` reloads the same resource when something the loader does not read changes (a
 * lifecycle status, a revision counter): like `reload`, the previous data stays visible.
 */
export function useAsyncResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  refreshKey?: string | number | null,
  { keepPreviousData = false }: { keepPreviousData?: boolean } = {},
) {
  const [state, setState] = useState<ResourceState<T>>({
    status: 'loading',
    data: null,
    error: null,
  });
  const [version, setVersion] = useState(0);
  const previousLoader = useRef(loader);
  const previousKey = useRef(refreshKey);

  useEffect(() => {
    const controller = new AbortController();
    if (previousLoader.current !== loader) {
      previousLoader.current = loader;
      setState((current) => ({
        status: 'loading',
        data: keepPreviousData ? current.data : null,
        error: null,
      }));
    } else if (previousKey.current !== refreshKey) {
      setState((current) => ({ status: 'loading', data: current.data, error: null }));
    }
    previousKey.current = refreshKey;
    async function load() {
      // StrictMode can clean up the first effect before any IO needs to start.
      await Promise.resolve();
      if (controller.signal.aborted) return;
      try {
        const data = await loader(controller.signal);
        if (!controller.signal.aborted) setState({ status: 'success', data, error: null });
      } catch (error: unknown) {
        if (controller.signal.aborted || isAbortError(error)) return;
        setState((current) => ({
          status: 'error',
          data: current.data,
          error: normalizeError(error),
        }));
      }
    }
    void load();
    return () => controller.abort();
  }, [loader, version, refreshKey, keepPreviousData]);

  const reload = useCallback(() => {
    setState((current) => ({ status: 'loading', data: current.data, error: null }));
    setVersion((value) => value + 1);
  }, []);
  const setData = useCallback((updater: (current: T | null) => T) => {
    setState((current) => ({ status: 'success', data: updater(current.data), error: null }));
  }, []);

  return { ...state, reload, setData };
}
