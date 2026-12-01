import { apiRequest, iamPath, platformTenantPath } from '@/core/api';
import type { Row } from '@/shared/types/records';

/** Read-only lookups that turn identifiers into display names for the signed-in scope. */
const MEMBERSHIP = '/company-membership/api';
const id = encodeURIComponent;
const association = (tenantId: string) => `${MEMBERSHIP}/association/tenants/${tenantId}`;
const owner = (companyId: string) => `${MEMBERSHIP}/companies/${companyId}`;
const read = <T>(path: string, query?: Record<string, number>, signal?: AbortSignal) =>
  apiRequest<T>(path, { authenticated: true, query, signal });

export type DirectoryRecordKind = 'package' | 'membership';
export interface CompanyName {
  companyId: string;
  displayName: string;
}

export const directoryApi = {
  /** One page of the memberships visible to an association (TENANT) or a company (COMPANY). */
  memberships: (scopeType: string, scopeId: string, page: number, signal?: AbortSignal) =>
    read<Row>(
      `${scopeType === 'TENANT' ? association(scopeId) : owner(scopeId)}/memberships`,
      { page, pageSize: 100 },
      signal,
    ),
  role: (roleId: string) => read<Row>(iamPath(`/api/roles/${id(roleId)}`)),
  /** Bounded name-only lookup; the Platform service verifies the current Super Admin. */
  tenantNames: (tenantIds: readonly string[]) => {
    const query = new URLSearchParams();
    tenantIds.forEach((tenantId) => query.append('tenantIds', tenantId));
    return read<{ tenantId: string; displayName: string }[]>(
      platformTenantPath(`/api/admin/tenants/names?${query}`),
    );
  },
  /** The signed-in administrator's own association profile (displayName). */
  ownTenantProfile: (tenantId: string) =>
    read<Row>(platformTenantPath(`/api/tenants/${id(tenantId)}/profile`)),
  /** Public association branding (displayName), readable from any scope. */
  associationBranding: (tenantId: string) =>
    read<Row>(platformTenantPath(`/api/associations/${id(tenantId)}/colors`)),
  /** Read-only batch, authorized by Company for the current Super Admin. */
  /** Payer names on an association's invoices; open to the admin and to staff who may read those invoices. */
  associationCompanyNames: (tenantId: string, companyIds: readonly string[]) => {
    const query = new URLSearchParams();
    companyIds.forEach((companyId) => query.append('companyIds', companyId));
    return read<CompanyName[]>(`${association(tenantId)}/company-names?${query}`);
  },
  companyNames: (companyIds: readonly string[]) => {
    const query = new URLSearchParams();
    companyIds.forEach((companyId) => query.append('companyIds', companyId));
    return read<CompanyName[]>(`${MEMBERSHIP}/admin/companies/names?${query}`);
  },
  ownCompany: (companyId: string) => read<Row>(owner(companyId)),
  associationRecord: (tenantId: string, kind: DirectoryRecordKind, recordId: string) =>
    read<Row>(
      `${association(tenantId)}/${kind === 'package' ? 'membership-packages' : 'memberships'}/${id(recordId)}`,
    ),
};
