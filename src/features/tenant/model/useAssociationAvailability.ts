import { useResource } from '@/shared/hooks/useResource';
import { platformApi } from '@/features/platform';
export interface AssociationAvailability {
  tenantId: string;
  status: string;
  reason: string | null;
  changedAt: string | null;
  version: number;
}
export function useAssociationAvailability(tenantId: string | null) {
  return useResource<AssociationAvailability>(
    tenantId
      ? (signal) => platformApi.associationAvailability<AssociationAvailability>(tenantId, signal)
      : null,
    [tenantId],
  );
}
