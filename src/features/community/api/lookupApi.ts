import { apiRequest, platformTenantPath } from '@/core/api';

/**
 * Read-only lookups owned by Company & Membership and Platform & Tenant. They only turn IDs into
 * human-readable choices; Community validates every audience/eligibility target again server-side.
 */
const MEMBERSHIP_API = '/company-membership/api';

/** Company & Membership list envelope (`MembershipPage<T>`). */
export interface MembershipPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

/** Platform & Tenant list envelope (`PagedResponse<T>`). */
export interface PlatformPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface PackageOption {
  packageId: string;
  code: string;
  name: string;
  status: string;
}

export type MembershipStatus = 'PENDING_FEE' | 'ACTIVE' | 'SUSPENDED' | 'EXPIRED' | 'CANCELLED';

export interface CompanyMembership {
  membershipId: string;
  tenantId: string;
  companyId: string;
  packageId: string;
  status: MembershipStatus;
}

export interface AssociationDirectoryItem {
  tenantId: string;
  displayName: string;
  shortName: string | null;
}

const tenantPath = (tenantId: string) =>
  `${MEMBERSHIP_API}/association/tenants/${encodeURIComponent(tenantId)}`;

export const lookupApi = {
  packages: (tenantId: string, page: number, signal?: AbortSignal) =>
    apiRequest<MembershipPage<PackageOption>>(`${tenantPath(tenantId)}/membership-packages`, {
      authenticated: true,
      signal,
      // Omit status: historical audiences can still reference packages no longer on sale.
      query: { page, pageSize: 100 },
    }),
  /** The authenticated Company's own memberships (Company comes from IAM company-access). */
  myMemberships: (companyId: string, page: number, signal?: AbortSignal) =>
    apiRequest<MembershipPage<CompanyMembership>>(
      `${MEMBERSHIP_API}/companies/${encodeURIComponent(companyId)}/memberships`,
      { authenticated: true, signal, query: { page, pageSize: 100 } },
    ),
  associations: (page: number, signal?: AbortSignal) =>
    apiRequest<PlatformPage<AssociationDirectoryItem>>(platformTenantPath('/api/associations'), {
      authenticated: true,
      signal,
      query: { page, pageSize: 100 },
    }),
};

/** Loads every page of a bounded catalog (packages are small per tenant; capped defensively). */
export async function loadAllPages<T>(
  load: (page: number) => Promise<MembershipPage<T>>,
  maxPages = 10,
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const result = await load(page);
    items.push(...result.items);
    if (items.length >= result.total || result.items.length === 0) break;
  }
  return items;
}
