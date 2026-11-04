import type { CreateSupportInput } from '../model/support';
import { supportFileContentType } from '../model/supportFiles';
import { apiRequest, platformTenantPath, type ApiRequestOptions } from '@/core/api';
import type {
  AdminPlan,
  ImplementedCatalog,
  AssociationRegistration,
  AssociationRegistrationListItem,
  CatalogStatus,
  EffectiveEntitlements,
  EffectiveFeature,
  EffectiveQuotas,
  PagedResponse,
  PlanRequest,
  PlatformPlanDetail,
  PlatformPlanListItem,
  Subscription,
  SubscriptionChangeResult,
  SubscriptionRenewalPreview,
  SupportRequest,
  SupportRequestListItem,
  TenantActivationResult,
  TenantBranding,
  TenantDetail,
  TenantLifecycleResult,
  TenantProfile,
  TenantSummary,
  TenantUsage,
} from '../model/contracts';
import type { BillingInvoiceDetail, PaymentLaunch, PaymentIntent } from '../model/billingContracts';

function call<T>(path: `/api/${string}`, options: Omit<ApiRequestOptions, 'authenticated'> = {}) {
  return apiRequest<T>(platformTenantPath(path), { ...options, authenticated: true });
}

const id = encodeURIComponent;

function uploadBrandingImage(
  tenantId: string,
  kind: 'logo' | 'favicon',
  file: File,
  expectedUpdatedAt: string,
  signal?: AbortSignal,
) {
  const body = new FormData();
  body.append('file', file);
  body.append('expectedUpdatedAt', expectedUpdatedAt);
  return call<TenantBranding>(`/api/tenants/${id(tenantId)}/branding/${kind}`, {
    method: 'POST',
    body,
    signal,
    replayOnUnauthorized: false,
  });
}

function deleteBrandingImage(
  tenantId: string,
  kind: 'logo' | 'favicon',
  expectedUpdatedAt: string,
  signal?: AbortSignal,
) {
  return call<TenantBranding>(`/api/tenants/${id(tenantId)}/branding/${kind}`, {
    method: 'DELETE',
    body: { expectedUpdatedAt },
    signal,
    replayOnUnauthorized: false,
  });
}

function submitSupportRequest(
  path: `/api/${string}`,
  input: CreateSupportInput,
  signal?: AbortSignal,
  files: readonly File[] = [],
) {
  if (files.length === 0)
    return call<SupportRequest>(path, {
      method: 'POST',
      body: input,
      signal,
      replayOnUnauthorized: false,
    });
  const form = new FormData();
  form.append('subject', input.subject);
  form.append('description', input.description);
  if (input.recipientTenantId) form.append('recipientTenantId', input.recipientTenantId);
  for (const file of files)
    form.append('files', new File([file], file.name, { type: supportFileContentType(file) }));
  return call<SupportRequest>(`${path}/with-files`, {
    method: 'POST',
    body: form,
    signal,
    replayOnUnauthorized: false,
  });
}

export interface PageQuery {
  page: number;
  pageSize: number;
}

/**
 * Platform & Tenant endpoints (Gateway family `/platform-tenant`). Authorization is enforced by the
 * service from live IAM authority; the tenant scope is always the `{tenantId}` path segment.
 */
export const platformApi = {
  catalogCapabilities(signal?: AbortSignal) {
    return call<ImplementedCatalog>('/api/admin/platform/catalog-capabilities', { signal });
  },
  adminPlanDetail(planId: string, signal?: AbortSignal) {
    return call<PlatformPlanDetail>(`/api/admin/platform/plans/${id(planId)}`, { signal });
  },
  createManagedTenant(
    body: {
      clientRequestId: string;
      legalName: string;
      shortName: string | null;
      contactEmail: string;
      contactPhone: string | null;
      addressText: string | null;
      administratorEmail: string;
      administratorName: string;
    },
    signal?: AbortSignal,
  ) {
    return call<{
      tenantId: string;
      registrationId: string;
      administratorAccountId: string;
      emailAccepted: boolean;
    }>('/api/admin/tenants', { method: 'POST', body, signal });
  },
  selectInitialPlan(registrationId: string, planVersionId: string, signal?: AbortSignal) {
    return call<{ subscriptionId: string }>(
      `/api/association-registrations/${id(registrationId)}/select-plan`,
      {
        method: 'POST',
        body: { planVersionId },
        signal,
      },
    );
  },
  // ---- Plans (any verified account) ----
  listPlans(signal?: AbortSignal) {
    return call<PlatformPlanListItem[]>('/api/platform/plans', { signal });
  },
  getPlan(planId: string, signal?: AbortSignal) {
    return call<PlatformPlanDetail>(`/api/platform/plans/${id(planId)}`, { signal });
  },

  // ---- Assigned association: discovery and initial subscription ----
  myRegistrations(query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<AssociationRegistrationListItem>>(
      '/api/association-registrations/mine/page',
      { query: { ...query }, signal },
    );
  },
  getMyRegistration(registrationId: string, signal?: AbortSignal) {
    return call<AssociationRegistration>(`/api/association-registrations/${id(registrationId)}`, {
      signal,
    });
  },
  /**
   * Initial Platform subscription invoice of the caller's own ESTABLISHED administrator allocation. Platform picks
   * the tenant, term and invoice server-side; Billing errors surface as 503.
   */
  cancelInitialPayment(registrationId: string, subscriptionId: string, signal?: AbortSignal) {
    return call<undefined>(
      `/api/association-registrations/${id(registrationId)}/initial-billing/cancel`,
      {
        method: 'POST',
        body: { subscriptionId },
        signal,
        replayOnUnauthorized: false,
      },
    );
  },
  initialInvoice(registrationId: string, signal?: AbortSignal) {
    return call<BillingInvoiceDetail>(
      `/api/association-registrations/${id(registrationId)}/initial-billing/invoice`,
      { signal },
    );
  },
  /** Reuse the same ID for the same logical payment attempt. */
  startInitialPayment(registrationId: string, clientRequestId: string, signal?: AbortSignal) {
    return call<PaymentLaunch>(
      `/api/association-registrations/${id(registrationId)}/initial-billing/payment-intents`,
      {
        method: 'POST',
        body: {
          clientRequestId,
          returnOrigin: window.location.origin,
          returnPath: '/association/subscription',
        },
        signal,
      },
    );
  },
  refreshInitialPayment(registrationId: string, intentId: string, signal?: AbortSignal) {
    return call<PaymentIntent>(
      `/api/association-registrations/${id(registrationId)}/initial-billing/payment-intents/${id(intentId)}/refresh`,
      { method: 'POST', signal, replayOnUnauthorized: false },
    );
  },

  // ---- SUPER_ADMIN: catalog ----
  adminPlans(status: CatalogStatus | undefined, signal?: AbortSignal) {
    return call<AdminPlan[]>('/api/admin/platform/plans', { query: { status }, signal });
  },
  createPlan(body: PlanRequest, signal?: AbortSignal) {
    return call<AdminPlan>('/api/admin/platform/plans', { method: 'POST', body, signal });
  },
  updatePlan(planId: string, body: PlanRequest, signal?: AbortSignal) {
    return call<AdminPlan>(`/api/admin/platform/plans/${id(planId)}`, {
      method: 'PUT',
      body,
      signal,
    });
  },

  // ---- SUPER_ADMIN: tenants ----
  adminTenants(query: PageQuery & { status?: string }, signal?: AbortSignal) {
    return call<PagedResponse<TenantSummary>>('/api/admin/tenants', {
      query: { ...query },
      signal,
    });
  },
  adminTenant(tenantId: string, signal?: AbortSignal) {
    return call<TenantDetail>(`/api/admin/tenants/${id(tenantId)}`, { signal });
  },
  adminTenantSubscriptions(tenantId: string, query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<Subscription>>(`/api/admin/tenants/${id(tenantId)}/subscriptions`, {
      query: { ...query },
      signal,
    });
  },
  completeProvisioning(tenantId: string, signal?: AbortSignal) {
    return call<TenantActivationResult>(
      `/api/admin/tenants/${id(tenantId)}/complete-provisioning`,
      { method: 'POST', signal },
    );
  },
  tenantSuspension(
    tenantId: string,
    action: 'suspend' | 'restore',
    version: number,
    reason: string,
    signal?: AbortSignal,
  ) {
    return call<TenantLifecycleResult>(`/api/admin/tenants/${id(tenantId)}/${action}`, {
      method: 'POST',
      body: { version, reason },
      signal,
    });
  },
  tenantLifecycle(
    tenantId: string,
    action: 'reactivate' | 'start-closing' | 'close',
    signal?: AbortSignal,
  ) {
    return call<TenantLifecycleResult>(`/api/admin/tenants/${id(tenantId)}/${action}`, {
      method: 'POST',
      signal,
    });
  },
  // ---- SUPER_ADMIN: support review ----
  adminSupportRequests(
    query: PageQuery & { search?: string; status?: string; channel?: string },
    signal?: AbortSignal,
  ) {
    return call<PagedResponse<SupportRequestListItem>>('/api/admin/support-requests/page', {
      query: { ...query },
      signal,
    });
  },
  adminSupportRequest(requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(`/api/admin/support-requests/${id(requestId)}`, { signal });
  },
  // ---- Tenant workspace (ASSOCIATION_ADMIN / permitted tenant operator) ----
  tenantProfile(tenantId: string, signal?: AbortSignal) {
    return call<TenantProfile>(`/api/tenants/${id(tenantId)}/profile`, { signal });
  },
  updateTenantProfile(
    tenantId: string,
    // Only the description is free; identity and contacts change through an approved change request.
    body: { description: string | null; expectedUpdatedAt: string },
    signal?: AbortSignal,
  ) {
    return call<TenantProfile>(`/api/tenants/${id(tenantId)}/profile`, {
      method: 'PUT',
      body,
      signal,
    });
  },
  tenantBranding(tenantId: string, signal?: AbortSignal) {
    return call<TenantBranding>(`/api/tenants/${id(tenantId)}/branding`, { signal });
  },
  uploadTenantLogo(tenantId: string, file: File, expectedUpdatedAt: string, signal?: AbortSignal) {
    return uploadBrandingImage(tenantId, 'logo', file, expectedUpdatedAt, signal);
  },
  uploadTenantFavicon(
    tenantId: string,
    file: File,
    expectedUpdatedAt: string,
    signal?: AbortSignal,
  ) {
    return uploadBrandingImage(tenantId, 'favicon', file, expectedUpdatedAt, signal);
  },
  deleteTenantLogo(tenantId: string, expectedUpdatedAt: string, signal?: AbortSignal) {
    return deleteBrandingImage(tenantId, 'logo', expectedUpdatedAt, signal);
  },
  deleteTenantFavicon(tenantId: string, expectedUpdatedAt: string, signal?: AbortSignal) {
    return deleteBrandingImage(tenantId, 'favicon', expectedUpdatedAt, signal);
  },
  updateTenantBranding(
    tenantId: string,
    body: Pick<TenantBranding, 'primaryColor' | 'secondaryColor'> & { expectedUpdatedAt: string },
    signal?: AbortSignal,
  ) {
    return call<TenantBranding>(`/api/tenants/${id(tenantId)}/branding`, {
      method: 'PUT',
      body,
      signal,
    });
  },
  entitlements(tenantId: string, signal?: AbortSignal) {
    return call<EffectiveEntitlements>(`/api/tenants/${id(tenantId)}/entitlements`, { signal });
  },
  featureSettings(tenantId: string, signal?: AbortSignal) {
    return call<EffectiveEntitlements>(`/api/tenants/${id(tenantId)}/feature-settings`, {
      signal,
    });
  },
  adminFeatureSettings(tenantId: string, signal?: AbortSignal) {
    return call<EffectiveEntitlements>(`/api/admin/tenants/${id(tenantId)}/feature-settings`, {
      signal,
    });
  },
  setAdminFeatureSetting(
    tenantId: string,
    featureCode: string,
    enabled: boolean,
    signal?: AbortSignal,
  ) {
    return call<EffectiveFeature>(
      `/api/admin/tenants/${id(tenantId)}/feature-settings/${id(featureCode)}`,
      { method: 'PUT', body: { enabled }, signal },
    );
  },
  quotasForTenant(tenantId: string, signal?: AbortSignal) {
    return call<EffectiveQuotas>(`/api/tenants/${id(tenantId)}/quotas`, { signal });
  },
  usage(
    tenantId: string,
    query: { quotaId?: string; periodStart?: string; periodEnd?: string },
    signal?: AbortSignal,
  ) {
    return call<TenantUsage[]>(`/api/tenants/${id(tenantId)}/usage`, {
      query: { ...query },
      signal,
    });
  },
  subscription(tenantId: string, subscriptionId: string, signal?: AbortSignal) {
    return call<Subscription>(`/api/tenants/${id(tenantId)}/subscriptions/${id(subscriptionId)}`, {
      signal,
    });
  },
  async subscriptionHistory(tenantId: string, signal?: AbortSignal) {
    const items: Subscription[] = [];
    for (let page = 1, totalPages = 1; page <= totalPages; page++) {
      const history = await call<PagedResponse<Subscription>>(
        `/api/tenants/${id(tenantId)}/subscriptions`,
        {
          query: { page, pageSize: 100 },
          signal,
        },
      );
      items.push(...history.items);
      totalPages = history.totalPages;
    }
    return items;
  },
  subscriptions(tenantId: string, query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<Subscription>>(`/api/tenants/${id(tenantId)}/subscriptions`, {
      query: { ...query },
      signal,
    });
  },
  currentSubscription(tenantId: string, signal?: AbortSignal) {
    return call<Subscription>(`/api/tenants/${id(tenantId)}/subscriptions/current`, { signal });
  },
  renewalPreview(tenantId: string, signal?: AbortSignal) {
    return call<SubscriptionRenewalPreview>(
      `/api/tenants/${id(tenantId)}/subscriptions/renewal-preview`,
      { signal },
    );
  },
  renewSubscription(
    tenantId: string,
    expectedPlanVersionId: string,
    expectedSubscriptionId: string,
    signal?: AbortSignal,
  ) {
    return call<SubscriptionChangeResult>(`/api/tenants/${id(tenantId)}/subscriptions/renew`, {
      method: 'POST',
      body: { expectedPlanVersionId, expectedSubscriptionId },
      signal,
      replayOnUnauthorized: false,
    });
  },
  changeSubscription(
    tenantId: string,
    targetPlanVersionId: string,
    signal?: AbortSignal,
    acceptRemainingTimeLoss = false,
  ) {
    return call<SubscriptionChangeResult>(
      `/api/tenants/${id(tenantId)}/subscriptions/change-plan`,
      {
        method: 'POST',
        body: { targetPlanVersionId, acceptRemainingTimeLoss },
        signal,
      },
    );
  },
  cancelSubscription(tenantId: string, subscriptionId: string, signal?: AbortSignal) {
    return call<Subscription>(
      `/api/tenants/${id(tenantId)}/subscriptions/${id(subscriptionId)}/cancel`,
      { method: 'POST', signal },
    );
  },
  activateSubscriptionNow(tenantId: string, subscriptionId: string, signal?: AbortSignal) {
    return call<Subscription>(
      `/api/tenants/${id(tenantId)}/subscriptions/${id(subscriptionId)}/activate-now`,
      {
        method: 'POST',
        body: { acceptRemainingTimeLoss: true },
        signal,
        replayOnUnauthorized: false,
      },
    );
  },
  tenantSupportRequests(tenantId: string, query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<SupportRequestListItem>>(
      `/api/tenants/${id(tenantId)}/support-requests/page`,
      { query: { ...query }, signal },
    );
  },
  tenantSupportRequest(tenantId: string, requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(`/api/tenants/${id(tenantId)}/support-requests/${id(requestId)}`, {
      signal,
    });
  },
  createSupportRequest(
    tenantId: string,
    body: CreateSupportInput,
    signal?: AbortSignal,
    files: readonly File[] = [],
  ) {
    return submitSupportRequest(
      `/api/tenants/${id(tenantId)}/support-requests`,
      body,
      signal,
      files,
    );
  },
  // ---- BUSINESS_OWNER: the company's own support channel to the platform ----
  companySupportRecipients(companyId: string, signal?: AbortSignal) {
    return call<{ tenantId: string; displayName: string }[]>(
      `/api/companies/${id(companyId)}/support-requests/recipients`,
      { signal },
    );
  },
  associationSupportInbox(tenantId: string, query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<SupportRequestListItem>>(
      `/api/tenants/${id(tenantId)}/support-inbox`,
      { query: { ...query }, signal },
    );
  },
  associationSupportRequest(tenantId: string, requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(`/api/tenants/${id(tenantId)}/support-inbox/${id(requestId)}`, {
      signal,
    });
  },
  companySupportRequests(companyId: string, query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<SupportRequestListItem>>(
      `/api/companies/${id(companyId)}/support-requests`,
      { query: { ...query }, signal },
    );
  },
  companySupportRequest(companyId: string, requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(
      `/api/companies/${id(companyId)}/support-requests/${id(requestId)}`,
      { signal },
    );
  },
  createCompanySupportRequest(
    companyId: string,
    body: CreateSupportInput,
    signal?: AbortSignal,
    files: readonly File[] = [],
  ) {
    return submitSupportRequest(
      `/api/companies/${id(companyId)}/support-requests`,
      body,
      signal,
      files,
    );
  },
  associationColors(tenantId: string, signal?: AbortSignal) {
    return call<{
      tenantId: string;
      primaryColor: string | null;
      secondaryColor: string | null;
      displayName?: string | null;
      subdomain?: string | null;
      logoUrl?: string | null;
    }>(`/api/associations/${id(tenantId)}/colors`, { signal });
  },
};
