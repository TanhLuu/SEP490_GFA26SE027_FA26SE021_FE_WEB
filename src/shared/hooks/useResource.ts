import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { RequestContext } from '@/core/api/httpClient';
import { normalizeError } from '@/core/errors';
interface State<T> {
  data?: T;
  error?: ReturnType<typeof normalizeError>;
  loading: boolean;
  busy: boolean;
  writable: boolean;
}
class RemoteResource<T> {
  private state: State<T> = { loading: false, busy: false, writable: false };
  private listeners = new Set<() => void>();
  private controller?: AbortController;
  constructor(private loader: ((signal: AbortSignal) => Promise<T>) | null) {}
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.state;
  private update(next: Partial<State<T>>) {
    this.state = { ...this.state, ...next };
    this.listeners.forEach((l) => l());
  }
  cancel = () => this.controller?.abort();
  private async load() {
    if (!this.loader) return;
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.update({ loading: true, writable: false, error: undefined });
    // Skip a load whose effect was already cleaned up during the same mount cycle.
    await Promise.resolve();
    if (controller.signal.aborted) return;
    try {
      const data = await this.loader(controller.signal);
      if (!controller.signal.aborted) this.update({ data, writable: true });
    } catch (error) {
      if (!controller.signal.aborted) {
        this.update({ error: normalizeError(error), writable: false });
        throw error;
      }
    } finally {
      if (!controller.signal.aborted) this.update({ loading: false });
    }
  }
  reload = () => {
    if (!this.state.busy) void this.load().catch(() => {});
  };
  /** Runs one feature API write (never replayed after token rotation), then reloads. */
  mutate = async (operation: (context: RequestContext) => Promise<unknown>) => {
    if (!this.state.writable || this.state.busy || this.state.loading)
      return { status: 'skipped' } as const;
    this.update({ busy: true, writable: false });
    try {
      const value = await operation({ replayOnUnauthorized: false });
      await this.load();
      return { status: 'success', value } as const;
    } catch (error) {
      this.update({ error: normalizeError(error), writable: false });
      return { status: 'error', error } as const;
    } finally {
      this.update({ busy: false });
    }
  };
}
/**
 * Loads one resource through a feature API function. `deps` identify the resource (route
 * parameters, filters): a change creates a new resource; the loader itself may be an inline arrow.
 */
export function useResource<T>(
  loader: ((signal: AbortSignal) => Promise<T>) | null,
  deps: readonly unknown[] = [],
) {
  const blocked = useMutationsBlocked();
  const key = JSON.stringify([loader === null, ...deps]);
  // The resource is keyed by its identity (deps), not by the inline loader's referential identity.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const resource = useMemo(() => new RemoteResource<T>(loader), [key]);
  const state = useSyncExternalStore(resource.subscribe, resource.getSnapshot);
  useEffect(() => {
    resource.reload();
    return resource.cancel;
  }, [resource]);
  return {
    ...state,
    writable: state.writable && !blocked,
    reload: resource.reload,
    mutate: blocked ? async () => ({ status: 'skipped' as const }) : resource.mutate,
  };
}
