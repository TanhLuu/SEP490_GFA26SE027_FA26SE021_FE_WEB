import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest, type ApiRequestOptions } from '@/core/api/httpClient';
import { normalizeError, type AppError } from '@/core/errors';
import { useAsyncResource } from './useAsyncResource';
import { useSubmitAction } from './useSubmitAction';

/** Mount with a key when the record/query changes. Mutations never replay after token rotation. */
export function useManagedResource<T>(loader: (signal: AbortSignal) => Promise<T>) {
  // Callers pass inline loaders and remount (key) on record/query changes, so the loader seen by
  // useAsyncResource (which reloads on loader identity) must stay stable for the mount.
  const blocked = useMutationsBlocked();
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);
  const stableLoader = useCallback((signal: AbortSignal) => loaderRef.current(signal), []);
  const resource = useAsyncResource(stableLoader);
  const [mutationError, setMutationError] = useState<AppError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const action = useSubmitAction((signal, path: string, options: ApiRequestOptions) =>
    apiRequest<unknown>(path, {
      ...options,
      signal,
      authenticated: true,
      replayOnUnauthorized: false,
    }),
  );
  const writable =
    !blocked && resource.status === 'success' && !action.pending && mutationError?.status !== 409;
  async function mutate(path: string, options: ApiRequestOptions, message = 'Đã lưu thay đổi.') {
    if (!writable) return { status: 'skipped' } as const;
    setMutationError(null);
    setNotice(null);
    const result = await action.run(path, options);
    if (result.status === 'success') {
      resource.reload();
      setNotice(message);
    } else if (result.status === 'error') {
      const error = normalizeError(result.error);
      setMutationError(error);
      // Fetch current state, but keep writes blocked until the user reviews and acknowledges it.
      if (error.status === 409) resource.reload();
    }
    return result;
  }
  function reload() {
    setMutationError(null);
    setNotice(null);
    resource.reload();
  }
  return { ...resource, reload, mutate, writable, busy: action.pending, mutationError, notice };
}
