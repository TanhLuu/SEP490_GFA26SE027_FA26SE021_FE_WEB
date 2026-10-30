import { useResource } from '@/shared/hooks/useResource';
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
      ? `/platform-tenant/api/associations/${encodeURIComponent(tenantId)}/availability`
      : null,
  );
}
