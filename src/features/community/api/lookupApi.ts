import { apiRequest } from '@/core/api';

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

export interface PackageOption {
  packageId: string;
  code: string;
  name: string;
  status: string;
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
};
