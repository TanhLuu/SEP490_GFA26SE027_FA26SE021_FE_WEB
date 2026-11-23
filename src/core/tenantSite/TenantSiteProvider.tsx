import { useEffect, useState, type ReactNode } from 'react';
import { appConfig } from '@/core/config/env';
import { gatewayUrl } from '@/core/api';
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
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setVersion(Date.now());
    window.addEventListener('tenant-branding-changed', refresh);
    return () => window.removeEventListener('tenant-branding-changed', refresh);
  }, []);
  useEffect(() => {
    const label = subdomain;
    if (!label) return;
    const controller = new AbortController();
    async function load(label: string) {
      await Promise.resolve();
      if (controller.signal.aborted) return;
      try {
        const site = await fetchTenantSite(label, controller.signal, version);
        if (!controller.signal.aborted) setState({ status: 'resolved', site });
      } catch {
        if (!controller.signal.aborted) setState({ status: 'unknown', subdomain: label });
      }
    }
    void load(label);
    return () => controller.abort();
  }, [subdomain, version]);
  // Never retain another host's identity/colors while resolving a new host.
  const currentState: TenantSiteState = !subdomain
    ? { status: 'none' }
    : (state.status === 'resolved' && state.site.subdomain === subdomain) ||
        ((state.status === 'loading' || state.status === 'unknown') &&
          state.subdomain === subdomain)
      ? state
      : { status: 'loading', subdomain };
  const faviconUrl = currentState.status === 'resolved' ? currentState.site.faviconUrl : null;
  useEffect(() => {
    if (!faviconUrl) return;
    const previous = [...document.head.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')];
    previous.forEach((link) => link.remove());
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.href = gatewayUrl(faviconUrl);
    document.head.append(icon);
    return () => {
      icon.remove();
      previous.forEach((link) => document.head.append(link));
    };
  }, [faviconUrl]);
  return <TenantSiteContext.Provider value={currentState}>{children}</TenantSiteContext.Provider>;
}
