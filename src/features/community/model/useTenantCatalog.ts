import { useCallback } from 'react';
import { normalizeError, type AppError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { loadAllPages, lookupApi, type TierOption, type UnitOption } from '../api/lookupApi';

export interface TenantCatalog {
  tiers: TierOption[];
  units: UnitOption[];
  tiersError: AppError | null;
  unitsError: AppError | null;
}

async function settle<T>(work: Promise<T[]>): Promise<[T[], AppError | null]> {
  try {
    return [await work, null];
  } catch (error) {
    return [[], normalizeError(error)];
  }
}

/**
 * Membership tiers and organization units of the tenant, used to show names instead of IDs in
 * audience and eligibility selectors. Each catalog fails independently (for example a staff role
 * without membership read access) so the rest of the form keeps working.
 */
export function useTenantCatalog(tenantId: string) {
  const loader = useCallback(
    async (signal: AbortSignal): Promise<TenantCatalog> => {
      const [[tiers, tiersError], [units, unitsError]] = await Promise.all([
        settle(loadAllPages((page) => lookupApi.tiers(tenantId, page, signal))),
        settle(loadAllPages((page) => lookupApi.units(tenantId, page, signal))),
      ]);
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      return { tiers, units, tiersError, unitsError };
    },
    [tenantId],
  );
  return useAsyncResource(loader);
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
  const remembered = known.get(key);
  if (remembered) return remembered;
  if (type === 'MEMBERSHIP_TIER') {
    const tier = catalog?.tiers.find((item) => item.tierId.toLowerCase() === key);
    if (tier) return `${tier.name} (${tier.code})`;
  }
  if (type === 'ORGANIZATION_UNIT') {
    const unit = catalog?.units.find((item) => item.organizationUnitId.toLowerCase() === key);
    if (unit) return unit.name;
  }
  // No by-ID display lookup exists for this reference; show a short, non-editable reference.
  return `Mã …${id.slice(-8)}`;
}
