import { useCallback, type ReactNode } from 'react';
import { tenantHomeHref, usePortalTenant } from '@/core/tenantSite';
import { platformApi } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { TenantColorContext, TenantSavedColorsContext } from '../model/tenantColorContext';
import { tenantColorStyle } from '../model/tenantColors';
import { TenantHomeContext, TenantNameContext, TenantLogoContext } from '../model/tenantHome';

/** Tenant identity/navigation remain independent of the host's presentation colors. */
export function TenantColorScope({
  tenantId,
  children,
}: {
  tenantId: string | null;
  children: ReactNode;
}) {
  const portal = usePortalTenant();
  const load = useCallback(
    (signal: AbortSignal) =>
      tenantId ? platformApi.associationColors(tenantId, signal) : Promise.resolve(null),
    [tenantId],
  );
  const resource = useAsyncResource(load);
  const colors = resource.data?.tenantId === tenantId ? resource.data : null;
  return (
    <TenantColorContext.Provider value={resource.reload}>
      <TenantSavedColorsContext.Provider value={colors}>
        <TenantHomeContext.Provider value={tenantId ? tenantHomeHref(colors?.subdomain) : '/'}>
          <TenantNameContext.Provider value={colors?.displayName?.trim() || null}>
            <TenantLogoContext.Provider value={colors?.logoUrl ?? null}>
              <div style={tenantColorStyle(portal)}>{children}</div>
            </TenantLogoContext.Provider>
          </TenantNameContext.Provider>
        </TenantHomeContext.Provider>
      </TenantSavedColorsContext.Provider>
    </TenantColorContext.Provider>
  );
}
