// Response/request shapes of the Platform & Tenant service (services/platform-tenant-service,
// Application/**/…Contracts.cs). JSON is camelCase, enums are strings, IDs are UUID strings.
// Platform keeps optimistic concurrency server-side: mutations carry no version and a concurrent
// change answers 409 (reload, then let the user decide).

export type AssociationRegistrationStatus =
  'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'NEED_MORE_INFO' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
export type InformationRequestStatus = 'OPEN' | 'RESPONDED' | 'CLOSED' | 'CANCELLED';
export type BillingPeriod = 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
export type CatalogStatus = 'ACTIVE' | 'INACTIVE';
export type TenantStatus =
  'PENDING' | 'PROVISIONING' | 'ACTIVE' | 'SUSPENDED' | 'CLOSING' | 'CLOSED';
export type TenantSubscriptionStatus =
  'PENDING_PAYMENT' | 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED';
export type SubscriptionOperation = 'INITIAL' | 'RENEW' | 'CHANGE_PLAN';
export type SupportRequestStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'CANCELLED';
export type TenantExportPackageStatus =
  'REQUESTED' | 'GENERATING' | 'READY' | 'DOWNLOADED' | 'EXPIRED' | 'FAILED';
export type TenantSettingValueType = 'STRING' | 'BOOLEAN' | 'NUMBER' | 'JSON';

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

// ---- Plan catalog ----

export interface PlanVersionSummary {
  planVersionId: string;
  versionNo: number;
  priceAmount: number;
  billingPeriod: BillingPeriod;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface PlatformPlanListItem {
  planId: string;
  code: string;
  name: string;
  description: string | null;
  status: CatalogStatus;
  versions: PlanVersionSummary[];
}

export interface PlanVersionFeature {
  featureId: string;
  code: string;
  name: string;
  status: CatalogStatus;
}

export interface PlanVersionQuota {
  quotaId: string;
  code: string;
  name: string;
  unit: string;
  limitValue: number;
}

export interface PlanVersionDetail extends PlanVersionSummary {
  planId: string;
  createdAt: string;
  features: PlanVersionFeature[];
  quotas: PlanVersionQuota[];
}

export interface PlatformPlanDetail {
  planId: string;
  code: string;
  name: string;
  description: string | null;
  status: CatalogStatus;
  createdAt: string;
  versions: PlanVersionDetail[];
}

export interface CatalogCapability {
  code: string;
  name: string;
  description: string;
  unit: string | null;
  consumer: string;
  featureCode?: string | null;
  isCore?: boolean;
}
export interface ImplementedCatalog {
  features: CatalogCapability[];
  quotas: CatalogCapability[];
  billingPeriods: { code: BillingPeriod; name: string }[];
}

export interface FeatureDefinition {
  featureId: string;
  code: string;
  name: string;
  description: string | null;
  status: CatalogStatus;
}

export interface QuotaDefinition {
  quotaId: string;
  code: string;
  name: string;
  unit: string;
  description: string | null;
}

export interface AdminPlan {
  planId: string;
  code: string;
  name: string;
  description: string | null;
  status: CatalogStatus;
  createdAt: string;
  configuration: PlanVersionDetail | null;
}
export interface PlanConfigurationRequest {
  priceAmount: number;
  billingPeriod: BillingPeriod;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  features: { code: string; quotas: { code: string; limitValue: number }[] }[];
  expectedPlanVersionId: string | null;
}
export interface PlanRequest {
  configuration?: PlanConfigurationRequest;
  code?: string;
  name: string;
  description: string | null;
  status: CatalogStatus;
}

export interface FeatureRequest {
  code?: string;
  name: string;
  description: string | null;
  status: CatalogStatus;
}

export interface QuotaRequest {
  code?: string;
  name: string;
  unit: string;
  description: string | null;
}

export interface CreatePlanVersionRequest {
  versionNo?: number;
  priceAmount: number;
  billingPeriod: BillingPeriod;
  effectiveFrom: string;
  effectiveTo: string | null;
  features: { featureId: string }[];
  quotas: { quotaId: string; limitValue: number }[];
}

// ---- Association registration ----

export interface RegistrationFields {
  legalName: string;
  shortName: string | null;
  contactEmail: string;
  contactPhone: string | null;
  addressText: string | null;
  representativeName: string;
  representativeEmail: string;
  requestedPlanVersionId: string | null;
}

export interface RequestedPlanVersion {
  planVersionId: string;
  planId: string;
  planCode: string;
  planName: string;
  versionNo: number;
  priceAmount: number;
  billingPeriod: BillingPeriod;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface RegistrationDocument {
  associationRegistrationDocumentId: string;
  documentType: string;
  fileName: string;
  objectKey: string;
  mimeType: string | null;
  checksum: string | null;
  uploadedByAccountId: string;
  createdAt: string;
}

export interface RegistrationInformationRequest {
  informationRequestId: string;
  requestedByAccountId: string;
  requestMessage: string;
  status: InformationRequestStatus;
  requestedAt: string;
  respondedAt: string | null;
  responseMessage: string | null;
  closedAt: string | null;
}

export interface RegistrationHistory {
  associationRegistrationHistoryId: string;
  fromStatus: AssociationRegistrationStatus | null;
  toStatus: AssociationRegistrationStatus;
  reason: string | null;
  changedByAccountId: string | null;
  changedAt: string;
}

export interface AssociationRegistration {
  associationRegistrationId: string;
  submittedByAccountId: string;
  legalName: string;
  shortName: string | null;
  contactEmail: string;
  contactPhone: string | null;
  addressText: string | null;
  representativeName: string;
  representativeEmail: string;
  requestedPlanVersion: RequestedPlanVersion | null;
  status: AssociationRegistrationStatus;
  approvedTenantId: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedByAccountId: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  documents: RegistrationDocument[];
  informationRequests: RegistrationInformationRequest[];
  history: RegistrationHistory[];
}

export interface AssociationRegistrationListItem {
  associationRegistrationId: string;
  submittedByAccountId: string;
  legalName: string;
  shortName: string | null;
  status: AssociationRegistrationStatus;
  requestedPlanVersion: RequestedPlanVersion | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface AddDocumentRequest {
  documentType: string;
  fileName: string;
  objectKey: string;
  mimeType: string | null;
  checksum: string | null;
}

// ---- Tenants and subscriptions ----

export interface TenantSubscriptionSummary {
  subscriptionId: string;
  planVersionId: string;
  status: TenantSubscriptionStatus;
  startsAt: string;
  endsAt: string;
  autoRenew: boolean;
  billingInvoiceId: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface TenantProfile {
  displayName: string;
  shortName: string | null;
  description: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  addressText: string | null;
  updatedAt: string;
}

export interface TenantBranding {
  logoObjectKey: string | null;
  faviconObjectKey: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  updatedAt: string;
}

export interface TenantStatusHistory {
  historyId: string;
  fromStatus: TenantStatus | null;
  toStatus: TenantStatus;
  reason: string | null;
  changedByAccountId: string | null;
  changedAt: string;
}

export interface TenantSummary {
  tenantId: string;
  tenantCode: string;
  legalName: string;
  status: TenantStatus;
  timezone: string;
  locale: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  currentSubscription: TenantSubscriptionSummary | null;
}

export interface TenantDetail extends TenantSummary {
  provisionedAt: string | null;
  activatedAt: string | null;
  closedAt: string | null;
  profile: TenantProfile | null;
  branding: TenantBranding | null;
  sourceAssociationRegistrationId: string | null;
  statusHistory: TenantStatusHistory[];
}

export interface ApprovalResult {
  associationRegistrationId: string;
  registrationStatus: AssociationRegistrationStatus;
  approvedAt: string;
  tenant: TenantSummary;
  subscription: TenantSubscriptionSummary;
}

export interface TenantLifecycleResult {
  tenantId: string;
  status: TenantStatus;
  activatedAt: string | null;
  closedAt: string | null;
  updatedAt: string;
  version: number;
  wasAlreadyApplied: boolean;
}

export interface TenantActivationResult {
  tenantId: string;
  subscriptionId: string;
  tenantStatus: string;
  subscriptionStatus: string;
  startsAt: string;
  endsAt: string;
  provisionedAt: string | null;
  activatedAt: string | null;
  wasAlreadyActive: boolean;
}

export interface Subscription {
  subscriptionId: string;
  tenantId: string;
  planVersion: {
    planId: string;
    planVersionId: string;
    versionNo: number;
    priceAmount: number;
    billingPeriod: BillingPeriod;
  };
  status: TenantSubscriptionStatus;
  startsAt: string;
  endsAt: string;
  autoRenew: boolean;
  billingInvoiceId: string | null;
  createdAt: string;
  updatedAt: string;
  operation: SubscriptionOperation;
  cancelAtPeriodEnd: boolean;
  cancellationReason: string | null;
  cancelledAt: string | null;
  paymentVerified: boolean;
  tenantOperational: boolean;
}

export interface QuotaChangeWarning {
  quotaId: string;
  usageValue: number;
  targetLimit: number;
  code: string;
}

export interface SubscriptionChangeResult {
  subscription: Subscription;
  warnings: QuotaChangeWarning[];
}

// ---- Entitlements, quotas, usage ----

export interface EffectiveFeature {
  featureId: string;
  code: string;
  name: string;
  isEnabled: boolean;
  platformEnabled: boolean;
  tenantEnabled: boolean;
  operationalEnabled: boolean;
  source: string;
  overrideId: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
}

export interface EffectiveEntitlements {
  tenantId: string;
  tenantOperational: boolean;
  evaluatedAt: string;
  features: EffectiveFeature[];
}

export interface EffectiveQuota {
  quotaId: string;
  code: string;
  name: string;
  unit: string;
  limitValue: number;
  source: string;
  overrideId: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
}

export interface EffectiveQuotas {
  tenantId: string;
  tenantOperational: boolean;
  evaluatedAt: string;
  quotas: EffectiveQuota[];
}

export interface QuotaSummary {
  quotaId: string;
  code: string;
  name: string;
  unit: string;
}

export interface TenantUsage {
  usageSnapshotId: string;
  quota: QuotaSummary;
  usageValue: number;
  effectiveLimit: number | null;
  percentageUsed: number | null;
  periodStart: string;
  periodEnd: string;
  capturedAt: string;
}

export interface TenantSetting {
  tenantSettingId: string;
  settingKey: string;
  settingValue: string;
  valueType: TenantSettingValueType;
  updatedAt: string;
}

export interface FeatureOverride {
  overrideId: string;
  tenantId: string;
  feature: { featureId: string; code: string; name: string };
  isEnabled: boolean;
  reason: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  createdByAccountId: string;
  createdAt: string;
}

export interface QuotaOverride {
  overrideId: string;
  tenantId: string;
  quota: QuotaSummary;
  limitValue: number;
  reason: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  createdByAccountId: string;
  createdAt: string;
}

// ---- Support and export ----

export interface SupportAccessGrant {
  grantId: string;
  supportRequestId: string;
  grantedToAccountId: string;
  scopeCode: string;
  reason: string;
  grantedAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface SupportRequest {
  supportRequestId: string;
  tenantId: string;
  requesterAccountId: string;
  category: string;
  subject: string;
  description: string;
  status: SupportRequestStatus;
  createdAt: string;
  resolvedAt: string | null;
  accessGrants: SupportAccessGrant[];
}

export interface SupportRequestListItem {
  supportRequestId: string;
  tenantId: string;
  category: string;
  subject: string;
  status: SupportRequestStatus;
  createdAt: string;
  resolvedAt: string | null;
}

/** Scope codes accepted by `POST …/access-grants` (SupportAccessScopes). */
export const SUPPORT_ACCESS_SCOPES = [
  'TENANT_PROFILE_READ',
  'TENANT_SETTINGS_READ',
  'TENANT_SUPPORT_DIAGNOSTICS',
] as const;

export interface TenantExportPackage {
  exportPackageId: string;
  tenantId: string;
  requestedByAccountId: string;
  status: TenantExportPackageStatus;
  objectAvailable: boolean;
  objectKey: string | null;
  manifestChecksumSha256: string | null;
  recordCount: number | null;
  generatedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}
