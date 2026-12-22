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
  TenantActivationResult,
  TenantBranding,
  TenantDetail,
  TenantLifecycleAction,
  TenantLifecycleResult,
  TenantLifecycleView,
  TenantProfile,
  TenantSummary,
  UnappliedPayment,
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
  myRegistrations(query: PageQuery, signal?: AbortSignal, replayOnUnauthorized = true) {
    return call<PagedResponse<AssociationRegistrationListItem>>(
      '/api/association-registrations/mine/page',
      { query: { ...query }, signal, replayOnUnauthorized },
    );
  },
  getMyRegistration(registrationId: string, signal?: AbortSignal, replayOnUnauthorized = true) {
    return call<AssociationRegistration>(`/api/association-registrations/${id(registrationId)}`, {
      signal,
      replayOnUnauthorized,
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
  adminTenants(
    query: PageQuery & { status?: string | readonly string[]; search?: string },
    signal?: AbortSignal,
  ) {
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
  /** What an association owes before it closes, who suspended it and its administrator's access. */
  tenantLifecycle(tenantId: string, signal?: AbortSignal) {
    return call<TenantLifecycleView>(`/api/admin/tenants/${id(tenantId)}/lifecycle`, { signal });
  },
  /** Every step needs the version last read and a reason; the association is told that reason. */
  changeTenantLifecycle(
    tenantId: string,
    action: TenantLifecycleAction,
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
  /** Money received for a package that could not be applied: puts it on the term it paid for. */
  applyUnappliedPayment(tenantId: string, eventId: string, signal?: AbortSignal) {
    return call<UnappliedPayment[]>(
      `/api/admin/tenants/${id(tenantId)}/unapplied-payments/${id(eventId)}/apply`,
      { method: 'POST', signal },
    );
  },
  /** The same money was handled outside BizConnect; only the note is recorded. */
  settleUnappliedPayment(tenantId: string, eventId: string, note: string, signal?: AbortSignal) {
    return call<UnappliedPayment[]>(
      `/api/admin/tenants/${id(tenantId)}/unapplied-payments/${id(eventId)}/settle`,
      { method: 'POST', body: { note }, signal },
    );
  },
  /** Super Admin: cancels a package purchase the association left unpaid. */
  cancelSubscriptionForAssociation(tenantId: string, subscriptionId: string, signal?: AbortSignal) {
    return call<Subscription>(
      `/api/admin/tenants/${id(tenantId)}/subscriptions/${id(subscriptionId)}/cancel`,
      { method: 'POST', signal },
    );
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
  /** This month's use against the plan: active members, AI analyses and member AI questions. */
  quotasForTenant(tenantId: string, signal?: AbortSignal) {
    return call<EffectiveQuotas>(`/api/tenants/${id(tenantId)}/quotas`, { signal });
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
  /** Re-reads the billing outcome of a platform plan term whose invoice was voided. */
  reconcileSubscription(tenantId: string, subscriptionId: string, signal?: AbortSignal) {
    return call(`/api/tenants/${tenantId}/subscriptions/${subscriptionId}/reconcile`, {
      method: 'POST',
      replayOnUnauthorized: false,
      signal,
    });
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
  adminSubscription<T>(tenantId: string, subscriptionId: string, signal?: AbortSignal) {
    return call<T>(`/api/admin/tenants/${id(tenantId)}/subscriptions/${id(subscriptionId)}`, {
      signal,
    });
  },
  /** Portal subdomain of an association, assigned by Super Admin. */
  tenantSite<T>(tenantId: string, signal?: AbortSignal) {
    return call<T>(`/api/admin/tenants/${id(tenantId)}/site`, { signal });
  },
  saveTenantSite<T>(
    tenantId: string,
    body: { subdomain: string | null; expectedVersion: number },
    signal?: AbortSignal,
  ) {
    return call<T>(`/api/admin/tenants/${id(tenantId)}/site`, {
      method: 'PUT',
      body,
      signal,
      replayOnUnauthorized: false,
    });
  },
  /** Whether every service keeps this association's data ready. */
  tenantStorage<T>(tenantId: string, signal?: AbortSignal) {
    return call<T>(`/api/admin/tenants/${id(tenantId)}/storage`, { signal });
  },
  ensureTenantStorage<T>(tenantId: string, signal?: AbortSignal) {
    return call<T>(`/api/admin/tenants/${id(tenantId)}/storage/ensure`, {
      method: 'POST',
      signal,
      replayOnUnauthorized: false,
    });
  },
  /** What the association's public portal page shows. */
  tenantLanding<T>(tenantId: string, signal?: AbortSignal) {
    return call<T>(`/api/tenants/${id(tenantId)}/landing`, { signal });
  },
  saveTenantLanding<T>(tenantId: string, body: unknown, signal?: AbortSignal) {
    return call<T>(`/api/tenants/${id(tenantId)}/landing`, {
      method: 'PUT',
      body,
      signal,
      replayOnUnauthorized: false,
    });
  },
  /** Whether an association is open (public); read by member-facing screens. */
  associationAvailability<T>(tenantId: string, signal?: AbortSignal) {
    return call<T>(`/api/associations/${id(tenantId)}/availability`, { signal });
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
