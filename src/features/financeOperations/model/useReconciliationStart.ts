import { useRef, useState } from 'react';
import { apiRequest } from '@/core/api';
import { tabSessionStore } from '@/core/storage';
import { normalizeError, type AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  BILLING,
  PLATFORM_SELECTOR,
  type Reconciliation,
  type ReconciliationRequest,
} from './financeContracts';
export function useReconciliationStart(accountId: string) {
  const key = `bizconnect.reconciliation.draft.${accountId}`;
  const [draft, setDraft] = useState<ReconciliationRequest | null>(() => {
    try {
      const value = tabSessionStore.get(key);
      return value ? (JSON.parse(value) as ReconciliationRequest) : null;
    } catch {
      return null;
    }
  });
  const [error, setError] = useState<AppError | null>(null);
  const starting = useRef(false);
  const action = useSubmitAction((signal, request: ReconciliationRequest) =>
    apiRequest<Reconciliation>(`${BILLING}/reconciliations`, {
      method: 'POST',
      body: request,
      query: PLATFORM_SELECTOR,
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
    }),
  );
  async function start(periodStart?: string, periodEnd?: string) {
    if (starting.current) return null;
    starting.current = true;
    try {
      const request = draft ?? {
        batchId: crypto.randomUUID(),
        periodStart: new Date(periodStart ?? '').toISOString(),
        periodEnd: new Date(periodEnd ?? '').toISOString(),
      };
      const encoded = JSON.stringify(request);
      tabSessionStore.set(key, encoded);
      if (tabSessionStore.get(key) !== encoded) {
        setError(normalizeError(new Error('Cannot persist reconciliation request')));
        return null;
      }
      setDraft(request);
      setError(null);
      const result = await action.run(request);
      if (result.status === 'error') setError(normalizeError(result.error));
      return result.status === 'success' ? result.value : null;
    } finally {
      starting.current = false;
    }
  }
  function clearConfirmed() {
    tabSessionStore.remove(key);
    setDraft(null);
    setError(null);
  }
  return { draft, error, pending: action.pending, start, clearConfirmed };
}
