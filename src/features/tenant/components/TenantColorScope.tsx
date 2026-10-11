import { useCallback, type ReactNode } from 'react';
import { platformApi } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { TenantColorContext } from '../model/tenantColorContext';
import { tenantColorStyle } from '../model/tenantColors';

/** Cosmetic identity only. Tenant permissions and Membership still come from the owner services. */
export function TenantColorScope({
  tenantId,
  children,
}: {
  tenantId: string | null;
  children: ReactNode;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      tenantId ? platformApi.associationColors(tenantId, signal) : Promise.resolve(null),
    [tenantId],
  );
  const resource = useAsyncResource(load);
  const colors =
    resource.status === 'success' && resource.data?.tenantId === tenantId ? resource.data : null;
  return (
    <TenantColorContext.Provider value={resource.reload}>
      <div style={tenantColorStyle(colors)} data-tenant-colors={tenantId ?? undefined}>
        {children}
      </div>
    </TenantColorContext.Provider>
  );
}
