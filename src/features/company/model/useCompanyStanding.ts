import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { row, text, type Row } from '@/shared/types/records';
import { companyApi } from '../api/companyApi';

/**
 * Platform standing of the signed-in owner's company. A suspended company keeps read access (profile,
 * invoices, reason) while services refuse its business actions; screens use this to explain why.
 */
export function useCompanyStanding() {
  const { accessContext } = useAuth();
  const companyId =
    accessContext.status === 'resolved' && accessContext.scopeType === 'COMPANY'
      ? accessContext.scopeId
      : null;
  const resource = useResource<Row>(
    companyId ? (signal) => companyApi.get(companyId, signal) : null,
    [companyId],
  );
  const company = resource.data ? row(resource.data.company) : null;
  return {
    suspended: company ? text(company, 'status') === 'SUSPENDED' : false,
    reason: company ? text(company, 'statusReason') : '',
  };
}
