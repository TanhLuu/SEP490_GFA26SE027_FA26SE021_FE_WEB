import { apiRequest, platformTenantPath, type ApiRequestOptions } from '@/core/api';
import type {
  AddDocumentRequest,
  AdminPlan,
  ImplementedCatalog,
  ApprovalResult,
  AssociationRegistration,
  AssociationRegistrationListItem,
  CatalogStatus,
  CreatePlanVersionRequest,
  EffectiveEntitlements,
  EffectiveFeature,
  EffectiveQuotas,
  FeatureDefinition,
  FeatureOverride,
  FeatureRequest,
  PagedResponse,
  PlanRequest,
  PlanVersionDetail,
  PlatformPlanDetail,
  PlatformPlanListItem,
  QuotaDefinition,
  QuotaOverride,
  QuotaRequest,
  RegistrationDocument,
  RegistrationFields,
  Subscription,
  SubscriptionChangeResult,
  SupportAccessGrant,
  SupportRequest,
  SupportRequestListItem,
  TenantActivationResult,
  TenantBranding,
  TenantDetail,
  TenantExportPackage,
  TenantLifecycleResult,
  TenantProfile,
  TenantSetting,
  TenantSettingValueType,
  TenantSummary,
  TenantUsage,
} from '../model/contracts';
import type { BillingInvoiceDetail, PaymentLaunch } from '../model/billingContracts';

function call<T>(path: `/api/${string}`, options: Omit<ApiRequestOptions, 'authenticated'> = {}) {
  return apiRequest<T>(platformTenantPath(path), { ...options, authenticated: true });
}

const id = encodeURIComponent;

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
  deleteFeature(featureId: string, signal?: AbortSignal) {
    return call<undefined>(`/api/admin/platform/features/${id(featureId)}`, {
      method: 'DELETE',
      signal,
    });
  },
  deleteQuota(quotaId: string, signal?: AbortSignal) {
    return call<undefined>(`/api/admin/platform/quotas/${id(quotaId)}`, {
      method: 'DELETE',
      signal,
    });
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

  // ---- Own association registrations (applicant) ----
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
  createRegistration(body: RegistrationFields, signal?: AbortSignal) {
    return call<AssociationRegistration>('/api/association-registrations', {
      method: 'POST',
      body,
      signal,
    });
  },
  updateRegistration(registrationId: string, body: RegistrationFields, signal?: AbortSignal) {
    return call<AssociationRegistration>(`/api/association-registrations/${id(registrationId)}`, {
      method: 'PUT',
      body,
      signal,
    });
  },
  submitRegistration(registrationId: string, signal?: AbortSignal) {
    return call<AssociationRegistration>(
      `/api/association-registrations/${id(registrationId)}/submit`,
      { method: 'POST', signal },
    );
  },
  withdrawRegistration(registrationId: string, reason: string | null, signal?: AbortSignal) {
    return call<AssociationRegistration>(
      `/api/association-registrations/${id(registrationId)}/withdraw`,
      { method: 'POST', body: { reason }, signal },
    );
  },
  addRegistrationDocument(registrationId: string, body: AddDocumentRequest, signal?: AbortSignal) {
    return call<RegistrationDocument>(
      `/api/association-registrations/${id(registrationId)}/documents`,
      { method: 'POST', body, signal },
    );
  },
  deleteRegistrationDocument(registrationId: string, documentId: string, signal?: AbortSignal) {
    return call<undefined>(
      `/api/association-registrations/${id(registrationId)}/documents/${id(documentId)}`,
      { method: 'DELETE', signal },
    );
  },
  respondInformationRequest(
    registrationId: string,
    requestId: string,
    message: string,
    signal?: AbortSignal,
  ) {
    return call<AssociationRegistration>(
      `/api/association-registrations/${id(registrationId)}/information-requests/${id(requestId)}/respond`,
      { method: 'POST', body: { message }, signal },
    );
  },

  /**
   * Initial Platform subscription invoice of the caller's own APPROVED registration. Platform picks
   * the tenant, term and invoice server-side; Billing errors surface as 503.
   */
  initialInvoice(registrationId: string, signal?: AbortSignal) {
    return call<BillingInvoiceDetail>(
      `/api/association-registrations/${id(registrationId)}/initial-billing/invoice`,
      { signal },
    );
  },
  /** Body is only `{clientRequestId}`; reuse the same ID for the same logical payment attempt. */
  startInitialPayment(registrationId: string, clientRequestId: string, signal?: AbortSignal) {
    return call<PaymentLaunch>(
      `/api/association-registrations/${id(registrationId)}/initial-billing/payment-intents`,
      { method: 'POST', body: { clientRequestId }, signal },
    );
  },

  // ---- SUPER_ADMIN: registration review ----
  adminRegistrations(
    query: PageQuery & { status?: string; submittedFrom?: string; submittedTo?: string },
    signal?: AbortSignal,
  ) {
    return call<PagedResponse<AssociationRegistrationListItem>>(
      '/api/admin/association-registrations',
      { query: { ...query }, signal },
    );
  },
  adminRegistration(registrationId: string, signal?: AbortSignal) {
    return call<AssociationRegistration>(
      `/api/admin/association-registrations/${id(registrationId)}`,
      { signal },
    );
  },
  startReview(registrationId: string, signal?: AbortSignal) {
    return call<AssociationRegistration>(
      `/api/admin/association-registrations/${id(registrationId)}/start-review`,
      { method: 'POST', signal },
    );
  },
  requestInformation(registrationId: string, message: string, signal?: AbortSignal) {
    return call<AssociationRegistration>(
      `/api/admin/association-registrations/${id(registrationId)}/request-information`,
      { method: 'POST', body: { message }, signal },
    );
  },
  rejectRegistration(registrationId: string, reason: string, signal?: AbortSignal) {
    return call<AssociationRegistration>(
      `/api/admin/association-registrations/${id(registrationId)}/reject`,
      { method: 'POST', body: { reason }, signal },
    );
  },
  approveRegistration(registrationId: string, signal?: AbortSignal) {
    return call<ApprovalResult>(
      `/api/admin/association-registrations/${id(registrationId)}/approve`,
      { method: 'POST', signal },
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
  createPlanVersion(planId: string, body: CreatePlanVersionRequest, signal?: AbortSignal) {
    return call<PlanVersionDetail>(`/api/admin/platform/plans/${id(planId)}/versions`, {
      method: 'POST',
      body,
      signal,
    });
  },
  features(status: CatalogStatus | undefined, signal?: AbortSignal) {
    return call<FeatureDefinition[]>('/api/admin/platform/features', {
      query: { status },
      signal,
    });
  },
  createFeature(body: FeatureRequest, signal?: AbortSignal) {
    return call<FeatureDefinition>('/api/admin/platform/features', {
      method: 'POST',
      body,
      signal,
    });
  },
  updateFeature(featureId: string, body: FeatureRequest, signal?: AbortSignal) {
    return call<FeatureDefinition>(`/api/admin/platform/features/${id(featureId)}`, {
      method: 'PUT',
      body,
      signal,
    });
  },
  quotas(signal?: AbortSignal) {
    return call<QuotaDefinition[]>('/api/admin/platform/quotas', { signal });
  },
  createQuota(body: QuotaRequest, signal?: AbortSignal) {
    return call<QuotaDefinition>('/api/admin/platform/quotas', { method: 'POST', body, signal });
  },
  updateQuota(quotaId: string, body: QuotaRequest, signal?: AbortSignal) {
    return call<QuotaDefinition>(`/api/admin/platform/quotas/${id(quotaId)}`, {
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
  tenantLifecycle(
    tenantId: string,
    action: 'suspend' | 'reactivate' | 'start-closing' | 'close',
    reason: string,
    signal?: AbortSignal,
  ) {
    return call<TenantLifecycleResult>(`/api/admin/tenants/${id(tenantId)}/${action}`, {
      method: 'POST',
      body: { reason },
      signal,
    });
  },
  featureOverrides(tenantId: string, signal?: AbortSignal) {
    return call<FeatureOverride[]>(`/api/admin/tenants/${id(tenantId)}/feature-overrides`, {
      signal,
    });
  },
  createFeatureOverride(
    tenantId: string,
    body: {
      featureId: string;
      isEnabled: boolean;
      reason: string;
      effectiveFrom: string;
      effectiveTo: string | null;
    },
    signal?: AbortSignal,
  ) {
    return call<FeatureOverride>(`/api/admin/tenants/${id(tenantId)}/feature-overrides`, {
      method: 'POST',
      body,
      signal,
    });
  },
  expireFeatureOverride(tenantId: string, overrideId: string, signal?: AbortSignal) {
    return call<FeatureOverride>(
      `/api/admin/tenants/${id(tenantId)}/feature-overrides/${id(overrideId)}/expire`,
      { method: 'POST', signal },
    );
  },
  quotaOverrides(tenantId: string, signal?: AbortSignal) {
    return call<QuotaOverride[]>(`/api/admin/tenants/${id(tenantId)}/quota-overrides`, {
      signal,
    });
  },
  createQuotaOverride(
    tenantId: string,
    body: {
      quotaId: string;
      limitValue: number;
      reason: string;
      effectiveFrom: string;
      effectiveTo: string | null;
    },
    signal?: AbortSignal,
  ) {
    return call<QuotaOverride>(`/api/admin/tenants/${id(tenantId)}/quota-overrides`, {
      method: 'POST',
      body,
      signal,
    });
  },
  expireQuotaOverride(tenantId: string, overrideId: string, signal?: AbortSignal) {
    return call<QuotaOverride>(
      `/api/admin/tenants/${id(tenantId)}/quota-overrides/${id(overrideId)}/expire`,
      { method: 'POST', signal },
    );
  },

  // ---- SUPER_ADMIN: support review ----
  adminSupportRequests(query: PageQuery, signal?: AbortSignal) {
    return call<PagedResponse<SupportRequestListItem>>('/api/admin/support-requests/page', {
      query: { ...query },
      signal,
    });
  },
  adminSupportRequest(requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(`/api/admin/support-requests/${id(requestId)}`, { signal });
  },
  supportTransition(
    requestId: string,
    action: 'start' | 'resolve' | 'close',
    signal?: AbortSignal,
  ) {
    return call<SupportRequest>(`/api/admin/support-requests/${id(requestId)}/${action}`, {
      method: 'POST',
      signal,
    });
  },
  grantSupportAccess(
    requestId: string,
    body: { grantedToAccountId: string; scopeCode: string; reason: string; expiresAt: string },
    signal?: AbortSignal,
  ) {
    return call<SupportAccessGrant>(`/api/admin/support-requests/${id(requestId)}/access-grants`, {
      method: 'POST',
      body,
      signal,
    });
  },
  revokeSupportAccess(requestId: string, grantId: string, signal?: AbortSignal) {
    return call<SupportAccessGrant>(
      `/api/admin/support-requests/${id(requestId)}/access-grants/${id(grantId)}/revoke`,
      { method: 'POST', signal },
    );
  },

  // ---- Tenant workspace (ASSOCIATION_ADMIN / permitted tenant operator) ----
  tenantProfile(tenantId: string, signal?: AbortSignal) {
    return call<TenantProfile>(`/api/tenants/${id(tenantId)}/profile`, { signal });
  },
  updateTenantProfile(
    tenantId: string,
    body: Omit<TenantProfile, 'updatedAt'> & { expectedUpdatedAt: string },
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
  updateTenantBranding(
    tenantId: string,
    body: Omit<TenantBranding, 'updatedAt'> & { expectedUpdatedAt: string },
    signal?: AbortSignal,
  ) {
    return call<TenantBranding>(`/api/tenants/${id(tenantId)}/branding`, {
      method: 'PUT',
      body,
      signal,
    });
  },
  tenantSettings(tenantId: string, signal?: AbortSignal) {
    return call<TenantSetting[]>(`/api/tenants/${id(tenantId)}/settings`, { signal });
  },
  upsertTenantSetting(
    tenantId: string,
    key: string,
    body: { value: string; valueType: TenantSettingValueType },
    signal?: AbortSignal,
  ) {
    return call<TenantSetting>(`/api/tenants/${id(tenantId)}/settings/${id(key)}`, {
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
  setFeaturePreference(
    tenantId: string,
    featureCode: string,
    enabled: boolean,
    signal?: AbortSignal,
  ) {
    return call<EffectiveFeature>(
      `/api/tenants/${id(tenantId)}/feature-settings/${id(featureCode)}`,
      { method: 'PUT', body: { enabled }, signal },
    );
  },
  quotasForTenant(tenantId: string, signal?: AbortSignal) {
    return call<EffectiveQuotas>(`/api/tenants/${id(tenantId)}/quotas`, { signal });
  },
  usage(tenantId: string, signal?: AbortSignal) {
    return call<TenantUsage[]>(`/api/tenants/${id(tenantId)}/usage`, { signal });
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
  changeSubscription(
    tenantId: string,
    action: 'renew' | 'change-plan',
    targetPlanVersionId: string,
    signal?: AbortSignal,
  ) {
    return call<SubscriptionChangeResult>(`/api/tenants/${id(tenantId)}/subscriptions/${action}`, {
      method: 'POST',
      body: { targetPlanVersionId },
      signal,
    });
  },
  cancelSubscription(
    tenantId: string,
    subscriptionId: string,
    reason: string,
    signal?: AbortSignal,
  ) {
    return call<Subscription>(
      `/api/tenants/${id(tenantId)}/subscriptions/${id(subscriptionId)}/cancel`,
      { method: 'POST', body: { reason, effectiveMode: 'END_OF_TERM' }, signal },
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
    body: { category: string; subject: string; description: string },
    signal?: AbortSignal,
  ) {
    return call<SupportRequest>(`/api/tenants/${id(tenantId)}/support-requests`, {
      method: 'POST',
      body,
      signal,
    });
  },
  cancelSupportRequest(tenantId: string, requestId: string, signal?: AbortSignal) {
    return call<SupportRequest>(
      `/api/tenants/${id(tenantId)}/support-requests/${id(requestId)}/cancel`,
      { method: 'POST', signal },
    );
  },
  exports(tenantId: string, signal?: AbortSignal) {
    return call<TenantExportPackage[]>(`/api/tenants/${id(tenantId)}/exports`, { signal });
  },
  requestExport(tenantId: string, signal?: AbortSignal) {
    return call<TenantExportPackage>(`/api/tenants/${id(tenantId)}/exports`, {
      method: 'POST',
      signal,
    });
  },
};
