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
