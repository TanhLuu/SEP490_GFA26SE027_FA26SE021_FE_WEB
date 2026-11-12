import { useState } from 'react';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import type { ExportStatus } from './contracts';
import { insightsErrorMessage } from './insightsModel';

/** Export requests made in this session (the service keeps no export history yet). */
export function useExportRequests(queue: (signal: AbortSignal) => Promise<ExportStatus>) {
  const [jobs, setJobs] = useState<ExportStatus[]>([]);
  const [error, setError] = useState<string | null>(null);
  const request = useSubmitAction(queue);
  async function submit() {
    setError(null);
    const outcome = await request.run();
    if (outcome.status === 'success') setJobs((current) => [outcome.value, ...current]);
    else if (outcome.status === 'error') setError(insightsErrorMessage(outcome.error));
  }
  return { jobs, error, pending: request.pending, submit };
}
