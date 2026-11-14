import { useState } from 'react';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import type { ExportStatus } from './contracts';
import { insightsErrorMessage } from './insightsModel';

/** Queues an export; `latest` is the request just made, shown first while the export list reloads. */
export function useExportRequests(queue: (signal: AbortSignal) => Promise<ExportStatus>) {
  const [latest, setLatest] = useState<ExportStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useSubmitAction(queue);
  async function submit() {
    setError(null);
    const outcome = await request.run();
    if (outcome.status === 'success') setLatest(outcome.value);
    else if (outcome.status === 'error') setError(insightsErrorMessage(outcome.error));
  }
  return { latest, error, pending: request.pending, submit };
}
