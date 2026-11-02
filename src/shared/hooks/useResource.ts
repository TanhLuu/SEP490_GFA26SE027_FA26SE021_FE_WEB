import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { apiRequest, type HttpMethod } from '@/core/api/httpClient';
import { normalizeError } from '@/core/errors';
type Query = Record<string, string | number | null | undefined>;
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
  constructor(
    private path: string | null,
    private query: Query,
    private authenticated = true,
  ) {}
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
    if (!this.path) return;
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.update({ loading: true, writable: false, error: undefined });
    // Skip a load whose effect was already cleaned up during the same mount cycle.
    await Promise.resolve();
    if (controller.signal.aborted) return;
    try {
      const data = await apiRequest<T>(this.path, {
        query: this.query,
        authenticated: this.authenticated,
        signal: controller.signal,
      });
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
  mutate = async (target: string, body: unknown, method: HttpMethod = 'POST', selector?: Query) => {
    if (!this.state.writable || this.state.busy || this.state.loading)
      return { status: 'skipped' } as const;
    this.update({ busy: true, writable: false });
    try {
      const value = await apiRequest<unknown>(target, {
        method,
        body,
        query: selector,
        authenticated: true,
        replayOnUnauthorized: false,
      });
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
export function useResource<T>(path: string | null, query: Query = {}, authenticated = true) {
  const blocked = useMutationsBlocked();
  const key = JSON.stringify(query);
  const resource = useMemo(
    () => new RemoteResource<T>(path, JSON.parse(key) as Query, authenticated),
    [path, key, authenticated],
  );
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
