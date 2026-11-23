import { useContext } from 'react';
import { TenantSiteContext, type TenantSite, type TenantSiteState } from './tenantSite';

export function useTenantSite(): TenantSiteState {
  return useContext(TenantSiteContext);
}

/** The resolved portal association, if any. */
export function usePortalTenant(): TenantSite | null {
  const state = useTenantSite();
  return state.status === 'resolved' ? state.site : null;
}
