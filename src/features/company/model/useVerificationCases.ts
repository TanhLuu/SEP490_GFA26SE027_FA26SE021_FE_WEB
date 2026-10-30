import { useResource } from '@/shared/hooks/useResource';
import type { Row } from '@/shared/types/records';
import { COMPANY_API } from './companyContracts';

/** The owner's verification cases (newest first). */
export function useVerificationCases(companyId: string | null) {
  return useResource<Row[]>(
    companyId ? `${COMPANY_API}/companies/${companyId}/verification-cases` : null,
  );
}

/** Pending platform work (submitted and under review cases) for the queue tab badge. */
export function useVerificationCounts() {
  return useResource<Row>(`${COMPANY_API}/admin/verification-cases/counts`);
}
