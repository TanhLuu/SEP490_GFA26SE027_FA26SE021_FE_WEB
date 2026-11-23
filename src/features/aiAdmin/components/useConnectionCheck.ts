import { useState } from 'react';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { aiApi } from '../api/aiAdminApi';
import { aiError, type AiConnectionResult } from '../model/contracts';
import { connectionOutcome, type ConnectionKind } from '../model/connectionOutcome';

/** Runs a provider or model connection test and keeps what the last one found. */
export function useConnectionCheck(kind: ConnectionKind, code: string, providerCode?: string) {
  const [result, setResult] = useState<AiConnectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const action = useSubmitAction((signal) =>
    aiApi.testConnection(kind, code, providerCode, signal),
  );
  return {
    pending: action.pending,
    unavailable: kind === 'models' && !providerCode,
    outcome: connectionOutcome(kind, result, error),
    run: async () => {
      setResult(null);
      setError(null);
      const response = await action.run();
      if (response.status === 'success') setResult(response.value);
      if (response.status === 'error') setError(aiError(normalizeError(response.error)));
    },
  };
}
