import { createContext } from 'react';
import { appConfig } from '@/core/config/env';
import { apiRequest, platformTenantPath } from '@/core/api';

/** Public portal data of an ACTIVE association (Platform `api/public/tenant-sites`). Never authority. */
export interface TenantSite {
  tenantId: string;
  subdomain: string;
  displayName: string;
  shortName: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  description?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  addressText?: string | null;
  /** Sections of the portal page chosen by the association (platform defaults until it saves its own). */
  landing?: TenantLanding | null;
}

export interface TenantLanding {
  tagline: string | null;
  showMemberCount: boolean;
  showPackages: boolean;
  showEvents: boolean;
  showNews: boolean;
  showFeaturedMembers: boolean;
  version: number;
  isDefault: boolean;
}

export type TenantSiteState =
  | { status: 'none' }
  | { status: 'loading'; subdomain: string }
  | { status: 'resolved'; site: TenantSite }
  | { status: 'unknown'; subdomain: string };

const DNS_LABEL = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;

/**
 * `hoabinh.bizconnect.vn` with base `bizconnect.vn` → `hoabinh`. Only one label in front of a configured
 * base domain counts; the bare base domain and deeper names are the general platform.
 */
export function subdomainOf(hostname: string, baseDomains: readonly string[]): string | null {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  for (const base of baseDomains) {
    if (!host.endsWith(`.${base}`)) continue;
    const label = host.slice(0, -(base.length + 1));
    return DNS_LABEL.test(label) ? label : null;
  }
  return null;
}

/** Portal address of a label under each configured base domain, on this page's scheme and port. */
export function portalUrls(
  subdomain: string,
  baseDomains: readonly string[] = appConfig.tenantBaseDomains,
): string[] {
  const { protocol, port } = window.location;
  return baseDomains.map((base) => `${protocol}//${subdomain}.${base}${port ? `:${port}` : ''}`);
}

/** Home of the signed-in association; keep the current configured base domain when possible. */
export function tenantHomeHref(
  subdomain: string | null | undefined,
  baseDomains: readonly string[] = appConfig.tenantBaseDomains,
  location: Pick<Location, 'hostname' | 'protocol' | 'port' | 'origin'> = window.location,
): string {
  const hostname = location.hostname.toLowerCase().replace(/\.$/, '');
  const base =
    baseDomains.find((domain) => hostname === domain || subdomainOf(hostname, [domain])) ??
    baseDomains[0];
  if (!base) return '/';
  const host = subdomain && DNS_LABEL.test(subdomain) ? `${subdomain}.${base}` : base;
  const href = `${location.protocol}//${host}${location.port ? `:${location.port}` : ''}/`;
  return new URL(href).origin === location.origin ? '/' : href;
}

export function fetchTenantSite(
  subdomain: string,
  signal?: AbortSignal,
  revision?: number,
): Promise<TenantSite> {
  return apiRequest<TenantSite>(
    platformTenantPath(`/api/public/tenant-sites/${encodeURIComponent(subdomain)}`),
    { signal, query: revision ? { brandingRevision: revision } : undefined },
  );
}

export const TenantSiteContext = createContext<TenantSiteState>({ status: 'none' });
