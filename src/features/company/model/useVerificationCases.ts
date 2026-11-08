import { useResource } from '@/shared/hooks/useResource';
import type { Row } from '@/shared/types/records';
import { adminCompanyApi, ownerVerificationApi } from '../api/companyApi';

/** The owner's verification cases (newest first). */
export function useVerificationCases(companyId: string | null) {
  return useResource<Row[]>(
    companyId ? (signal) => ownerVerificationApi.cases(companyId, signal) : null,
    [companyId],
  );
}

/** Pending platform work (submitted and under review cases) for the queue tab badge. */
export function useVerificationCounts() {
  return useResource<Row>((signal) => adminCompanyApi.caseCounts(signal));
}
