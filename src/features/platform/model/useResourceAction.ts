import { useCallback, useState } from 'react';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import type { AlertTone } from '@/shared/ui';
import {
  isUnknownOutcome,
  platformErrorMessage,
  UNKNOWN_OUTCOME_MESSAGE,
  type PlatformErrorContext,
} from './platformErrors';

export interface ActionFeedback {
  tone: AlertTone;
  message: string;
}

export interface ActionOptions<T> {
  success?: string;
  errors?: PlatformErrorContext;
  onSuccess?: (value: T) => void;
  /** Reload the authoritative resource after success (default true). */
  reloadOnSuccess?: boolean;
}

/**
 * One mutation at a time on an authoritative resource. Never retries and never bumps versions:
 * - success: optional message, then reload;
 * - 409: reload the latest state and ask the user to review it;
 * - no/uncertain response: reload to discover whether it was applied, do not repeat.
 * Returns the response value on success, otherwise undefined.
 */
export function useResourceAction(reload: () => void) {
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);
  const action = useSubmitAction((signal, task: (signal: AbortSignal) => Promise<unknown>) =>
    task(signal),
  );
  const runAction = action.run;

  const execute = useCallback(
    async <T>(
      task: (signal: AbortSignal) => Promise<T>,
      options: ActionOptions<T> = {},
    ): Promise<T | undefined> => {
      setFeedback(null);
      const result = await runAction(task);
      if (result.status === 'skipped') return undefined;
      if (result.status === 'success') {
        const value = result.value as T;
        if (options.success) setFeedback({ tone: 'success', message: options.success });
        options.onSuccess?.(value);
        if (options.reloadOnSuccess !== false) reload();
        return value;
      }
      const error = normalizeError(result.error);
      if (isUnknownOutcome(error) && error.status !== 503) {
        setFeedback({ tone: 'warning', message: UNKNOWN_OUTCOME_MESSAGE });
        reload();
      } else {
        setFeedback({ tone: 'danger', message: platformErrorMessage(error, options.errors) });
        if (error.status === 409 || error.status === 404) reload();
      }
      return undefined;
    },
    [reload, runAction],
  );

  return { execute, pending: action.pending, feedback, setFeedback };
}
