import { useEffect, useState, type ReactNode } from 'react';
import { appConfig } from '@/app/config/env';
import {
  fetchTenantSite,
  subdomainOf,
  TenantSiteContext,
  type TenantSiteState,
} from './tenantSite';

/** Resolves the association portal of the current host once per page load. */
export function TenantSiteProvider({
  children,
  hostname = window.location.hostname,
  baseDomains = appConfig.tenantBaseDomains,
}: {
  children: ReactNode;
  hostname?: string;
  baseDomains?: readonly string[];
}) {
  const subdomain = subdomainOf(hostname, baseDomains);
  const [state, setState] = useState<TenantSiteState>(() =>
    subdomain ? { status: 'loading', subdomain } : { status: 'none' },
  );
  useEffect(() => {
    if (!subdomain) return;
    const controller = new AbortController();
    fetchTenantSite(subdomain, controller.signal).then(
      (site) => setState({ status: 'resolved', site }),
      () => {
        if (!controller.signal.aborted) setState({ status: 'unknown', subdomain });
      },
    );
    return () => controller.abort();
  }, [subdomain]);
  return <TenantSiteContext.Provider value={state}>{children}</TenantSiteContext.Provider>;
}
