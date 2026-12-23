/**
 * API Gateway route prefixes (gateway/ocelot.json upstream templates). Service paths are relative
 * to the Gateway origin configured in core/config.
 */
const IAM_PREFIX = '/iam';
const PLATFORM_TENANT_PREFIX = '/platform-tenant';
const BILLING_PAYMENT_PREFIX = '/billing-payment';
const COMMUNITY_EVENT_PREFIX = '/community-event';

export function iamPath(path: `/api/${string}`): string {
  return `${IAM_PREFIX}${path}`;
}

/** Platform & Tenant service (`/platform-tenant/{everything}`). */
export function platformTenantPath(path: `/api/${string}`): string {
  return `${PLATFORM_TENANT_PREFIX}${path}`;
}

/** Billing & Payment service public user APIs only (`/billing-payment/{everything}`). */
export function billingPath(
  path: `/api/billing/${string}` | `/api/admin/billing/${string}`,
): string {
  return `${BILLING_PAYMENT_PREFIX}${path}`;
}

/** Community & Event service tenant-scoped APIs (`/community-event/{everything}`). */
export function communityEventPath(tenantId: string, path: `/${string}`): string {
  return `${COMMUNITY_EVENT_PREFIX}/api/tenants/${encodeURIComponent(tenantId)}${path}`;
}

/** Community & Event service Super Admin APIs about one association. */
export function communityEventAdminPath(tenantId: string, path: `/${string}`): string {
  return `${COMMUNITY_EVENT_PREFIX}/api/admin/tenants/${encodeURIComponent(tenantId)}${path}`;
}

/** B2B Networking public APIs (`/b2b-networking/{everything}`); `/api/internal/**` is never called. */
export function b2bPath(path: `/api/${string}`): string {
  return `/b2b-networking${path}`;
}

/** Insights & Audit public APIs (`/insights-audit/{everything}`). */
export function insightsPath(path: `/api/${string}`): string {
  return `/insights-audit${path}`;
}

/** Notification service public APIs (`/notification/{everything}`); `/api/internal/**` is never called. */
export function notificationPath(path: `/api/${string}`): string {
  return `/notification${path}`;
}
