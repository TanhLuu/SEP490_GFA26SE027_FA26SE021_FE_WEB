import { loadAllPages } from '@/shared/loadAllPages';
import { useCallback } from 'react';
import { normalizeError, type AppError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { lookupApi, type PackageOption } from '../api/lookupApi';

export interface TenantCatalog {
  packages: PackageOption[];
  packagesError: AppError | null;
}

async function settle<T>(work: Promise<T[]>): Promise<[T[], AppError | null]> {
  try {
    return [await work, null];
  } catch (error) {
    return [[], normalizeError(error)];
  }
}

/**
 * Membership packages of the tenant, used to show names instead of IDs in audience and eligibility
 * selectors. A failure (for example a staff role without membership read access) stays local so the
 * rest of the form keeps working.
 */
export function useTenantCatalog(tenantId: string) {
  const loader = useCallback(
    async (signal: AbortSignal): Promise<TenantCatalog> => {
      const [packages, packagesError] = await settle(
        loadAllPages((page) => lookupApi.packages(tenantId, page, signal)),
      );
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      return { packages, packagesError };
    },
    [tenantId],
  );
  return useAsyncResource(loader);
}

export function packageLabel(membershipPackage: PackageOption): string {
  const label = `${membershipPackage.name} (${membershipPackage.code})`;
  return membershipPackage.status === 'INACTIVE' ? `${label} – ngừng bán` : label;
}

/** Human-readable label of a stored audience/eligibility reference. */
export function referenceLabel(
  type: string,
  id: string | null | undefined,
  catalog: TenantCatalog | null,
  known: ReadonlyMap<string, string> = new Map(),
): string {
  if (!id) return 'Tất cả hội viên';
  const key = id.toLowerCase();
  if (type === 'MEMBERSHIP_PACKAGE') {
    if (catalog?.packagesError) return 'Không tải được danh sách gói hội viên.';
    const membershipPackage = catalog?.packages.find(
      (item) => item.packageId.toLowerCase() === key,
    );
    if (membershipPackage) return packageLabel(membershipPackage);
  }
  const remembered = known.get(key);
  if (remembered) return remembered;
  // A missing/inaccessible reference remains unnamed; never present its UUID as a label.
  return 'Chưa có tên đối tượng';
}
