import { useCallback, useEffect, useRef, useState } from 'react';

export type SubmitOutcome<T> =
  | { status: 'success'; value: T }
  | { status: 'error'; error: unknown }
  /** Ignored because a submission was already in flight, or the component unmounted. */
  | { status: 'skipped' };

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Runs one asynchronous submission at a time. A second call while one is pending is ignored
 * (duplicate-submit guard that does not depend on React re-rendering the disabled button first),
 * and an in-flight request is aborted when the component unmounts so no state is set afterwards.
 */
export function useSubmitAction<TArgs extends unknown[], TResult>(
  action: (signal: AbortSignal, ...args: TArgs) => Promise<TResult>,
) {
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const actionRef = useRef(action);

  useEffect(() => {
    actionRef.current = action;
  }, [action]);

  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );

  const run = useCallback(async (...args: TArgs): Promise<SubmitOutcome<TResult>> => {
    if (inFlight.current) return { status: 'skipped' };
    inFlight.current = true;
    const current = new AbortController();
    controller.current = current;
    setPending(true);
    try {
      const value = await actionRef.current(current.signal, ...args);
      return current.signal.aborted ? { status: 'skipped' } : { status: 'success', value };
    } catch (error) {
      if (current.signal.aborted || isAbort(error)) return { status: 'skipped' };
      return { status: 'error', error };
    } finally {
      inFlight.current = false;
      if (!current.signal.aborted) setPending(false);
    }
  }, []);

  return { run, pending };
}
