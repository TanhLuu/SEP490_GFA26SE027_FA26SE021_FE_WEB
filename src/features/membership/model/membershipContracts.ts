import { row, text, type Row } from '@/shared/types/records';
export const MEMBERSHIP_API = '/company-membership/api';
export function associationPath(tenantId: string) {
  return `${MEMBERSHIP_API}/association/tenants/${tenantId}`;
}
/** Platform directory of ACTIVE associations open to membership discovery (public display data only). */
export const ASSOCIATION_DIRECTORY_API = '/platform-tenant/api/associations';
/** Association-admin lookup of invitable (ACTIVE) companies; requires a search term. */
export function companyLookupPath(tenantId: string) {
  return `${associationPath(tenantId)}/company-lookup`;
}
export function ownerPath(companyId: string) {
  return `${MEMBERSHIP_API}/companies/${companyId}`;
}
function applicationComplete(view: Row): boolean {
  return (
    row(view.approvedBusinessRegistration ?? {}).status === 'APPROVED' &&
    row(view.company ?? {}).status === 'ACTIVE'
  );
}
export function canSubmitApplication(view: Row): boolean {
  return text(row(view.application), 'status') === 'DRAFT' && applicationComplete(view);
}
