/**
 * API Gateway route prefixes (gateway/ocelot.json upstream templates). Service paths are relative
 * to the Gateway origin configured in app/config.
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
export function billingPath(path: `/api/billing/${string}`): string {
  return `${BILLING_PAYMENT_PREFIX}${path}`;
}

/** Community & Event service tenant-scoped APIs (`/community-event/{everything}`). */
export function communityEventPath(tenantId: string, path: `/${string}`): string {
  return `${COMMUNITY_EVENT_PREFIX}/api/tenants/${encodeURIComponent(tenantId)}${path}`;
}
