import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RequestContext } from '@/core/api/httpClient';
import { normalizeError, type AppError } from '@/core/errors';
import { useAsyncResource } from './useAsyncResource';
import { useSubmitAction } from './useSubmitAction';

/** Mount with a key when the record/query changes. Mutations never replay after token rotation. */
/** `refreshKey`: list-query state (page, filters) whose change reloads the resource. */
export function useManagedResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  refreshKey?: string | number | null,
) {
  // Callers pass inline loaders and remount (key) on record/query changes, so the loader seen by
  // useAsyncResource (which reloads on loader identity) must stay stable for the mount.
  const blocked = useMutationsBlocked();
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);
  const stableLoader = useCallback((signal: AbortSignal) => loaderRef.current(signal), []);
  const resource = useAsyncResource(stableLoader, refreshKey);
  const [mutationError, setMutationError] = useState<AppError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // A write is never replayed after token rotation: the feature API receives replayOnUnauthorized=false.
  const action = useSubmitAction(
    (signal, operation: (context: RequestContext) => Promise<unknown>) =>
      operation({ signal, replayOnUnauthorized: false }),
  );
  const writable =
    !blocked && resource.status === 'success' && !action.pending && mutationError?.status !== 409;
  /** Runs one feature API write, then reloads the resource. `message: null` when the caller shows its own notice. */
  async function mutate(
    operation: (context: RequestContext) => Promise<unknown>,
    message: string | null = 'Đã lưu thay đổi.',
  ) {
    if (!writable) return { status: 'skipped' } as const;
    setMutationError(null);
    setNotice(null);
    const result = await action.run(operation);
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
