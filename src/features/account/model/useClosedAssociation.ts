import { useCallback } from 'react';
import { platformApi } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

export interface ClosedAssociation {
  name: string;
  status: 'CLOSING' | 'CLOSED';
  changedAt: string | null;
}

/** Upper bound of established registrations inspected, as in sign-in discovery. */
const MAX_ESTABLISHED = 5;

/**
 * Why an association administrator lost access: closing an association revokes its IAM grant, so the account arrives
 * here unresolved. The association it administered is found through its own established registration and its live
 * status read from Platform; anything else (or a failed lookup) yields null and the generic notice stays.
 */
export function useClosedAssociation(enabled: boolean) {
  const loader = useCallback(
    async (signal: AbortSignal): Promise<ClosedAssociation | null> => {
      if (!enabled) return null;
      const page = await platformApi.myRegistrations({ page: 1, pageSize: 20 }, signal, false);
      for (const item of page.items
        .filter((row) => row.status === 'ESTABLISHED')
        .slice(0, MAX_ESTABLISHED)) {
        const detail = await platformApi.getMyRegistration(
          item.associationRegistrationId,
          signal,
          false,
        );
        if (!detail.approvedTenantId) continue;
        const availability = await platformApi
          .associationAvailability<{ status: string; changedAt: string | null }>(
            detail.approvedTenantId,
            signal,
          )
          .catch(() => null);
        const status = availability?.status ?? detail.activation?.tenantStatus;
        if (status === 'CLOSING' || status === 'CLOSED')
          return {
            name: detail.shortName ? `${detail.legalName} (${detail.shortName})` : detail.legalName,
            status,
            changedAt: availability?.changedAt ?? null,
          };
      }
      return null;
    },
    [enabled],
  );
  return useAsyncResource(loader);
}
