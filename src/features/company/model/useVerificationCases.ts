import { useResource } from '@/shared/hooks/useResource';
import type { Row } from '@/shared/types/records';
import { ownerVerificationApi } from '../api/companyApi';

/** The owner's verification cases (newest first). */
export function useVerificationCases(companyId: string | null) {
  return useResource<Row[]>(
    companyId ? (signal) => ownerVerificationApi.cases(companyId, signal) : null,
    [companyId],
  );
}

/** Counts describe the loaded page, after its current filters. */
export function verificationCounts(items: Row[]) {
  return {
    submitted: items.filter((item) => item.status === 'SUBMITTED').length,
    underReview: items.filter((item) => item.status === 'UNDER_REVIEW').length,
  };
}
