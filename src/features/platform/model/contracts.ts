// Response/request shapes of the Platform & Tenant service (services/platform-tenant-service,
// Application/**/…Contracts.cs). JSON is camelCase, enums are strings, IDs are UUID strings.
// Platform keeps optimistic concurrency server-side: mutations carry no version and a concurrent
// change answers 409 (reload, then let the user decide).

type AssociationRegistrationStatus = 'PENDING_CREATION' | 'ESTABLISHED';
export type BillingPeriod = 'MONTHLY' | 'YEARLY';
export type CatalogStatus = 'ACTIVE' | 'INACTIVE';
export type TenantStatus =
  'PENDING' | 'PROVISIONING' | 'ACTIVE' | 'SUSPENDED' | 'CLOSING' | 'CLOSED';
export type TenantSubscriptionStatus =
  'PENDING_PAYMENT' | 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED';
export type SubscriptionOperation = 'INITIAL' | 'RENEW' | 'CHANGE_PLAN';
export type SupportRequestStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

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

interface PlanVersionFeature {
  featureId: string;
  code: string;
  name: string;
  status: CatalogStatus;
}

interface PlanVersionQuota {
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

interface CatalogCapability {
  required?: boolean;
  groupTitle?: string | null;
  inputLabel?: string | null;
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

export interface AdminPlan {
  planId: string;
  code: string;
  name: string;
  description: string | null;
  status: CatalogStatus;
  createdAt: string;
  configuration: PlanVersionDetail | null;
}
interface PlanConfigurationRequest {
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

// ---- Association registration ----

interface RequestedPlanVersion {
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

interface RegistrationHistory {
  associationRegistrationHistoryId: string;
  fromStatus: string | null;
  toStatus: string;
  changedByAccountId: string | null;
  changedAt: string;
}

export type OnboardingStep =
  | 'AWAITING_DOCUMENTS'
  | 'AWAITING_REVIEW'
  | 'NEEDS_SUPPLEMENT'
  | 'DOCUMENTS_REJECTED'
  | 'AWAITING_PLAN'
  | 'AWAITING_PAYMENT'
  | 'ACTIVATING'
  | 'ACTIVATION_DELAYED';

/** Where the setup of an association stands. The server works it out; both roles read the same step. */
export interface OnboardingProgress {
  step: OnboardingStep;
  /** Why the dossier came back, for NEEDS_SUPPLEMENT and DOCUMENTS_REJECTED. */
  reason: string | null;
  /** When the first payment was verified, once it was. */
  paidAt: string | null;
}

interface AssociationActivation {
  tenantId: string;
  tenantStatus: TenantStatus;
  initialSubscriptionStatus: TenantSubscriptionStatus | null;
  /** Null once the setup is over (active, suspended, closed). */
  onboarding?: OnboardingProgress | null;
  /** The association's tax ID as the Super Admin entered it (read-only). */
  taxId?: string | null;
}

export interface AssociationRegistration {
  activation: AssociationActivation | null;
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
  establishedAt: string | null;
  establishedByAccountId: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  history: RegistrationHistory[];
}

export interface AssociationRegistrationListItem {
  activation: AssociationActivation | null;
  associationRegistrationId: string;
  submittedByAccountId: string;
  legalName: string;
  shortName: string | null;
  status: AssociationRegistrationStatus;
  requestedPlanVersion: RequestedPlanVersion | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

// ---- Tenants and subscriptions ----

interface TenantSubscriptionSummary {
  subscriptionId: string;
  planVersionId: string;
  status: TenantSubscriptionStatus;
  startsAt: string;
  endsAt: string;
  billingInvoiceId: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface TenantProfile {
  displayName: string;
  shortName: string | null;
  description: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  addressText: string | null;
  updatedAt: string;
  /** Portal address on BizConnect, assigned by Super Admin; read-only for the association. */
  subdomain: string | null;
  /** Verified legal name; changes only through an approved change request. */
  legalName?: string | null;
  /** Tax ID; changes only through an approved change request. Empty for older associations. */
  taxId?: string | null;
}

export interface TenantBranding {
  logoObjectKey: string | null;
  faviconObjectKey: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  updatedAt: string;
  logoUrl: string | null;
  faviconUrl: string | null;
}

interface TenantStatusHistory {
  historyId: string;
  fromStatus: TenantStatus | null;
  toStatus: TenantStatus;
  changedByAccountId: string | null;
  changedAt: string;
  reason?: string | null;
}

export interface TenantSummary {
  tenantId: string;
  tenantCode: string;
  legalName: string;
  status: TenantStatus;
  createdAt: string;
  updatedAt: string;
  version: number;
  currentSubscription: TenantSubscriptionSummary | null;
  /** Null until it first operates; a closed one without it had its setup cancelled. */
  activatedAt: string | null;
  /** Null once the setup is over (active, suspended, closed). */
  onboarding?: OnboardingProgress | null;
}

export interface TenantDetail extends TenantSummary {
  provisionedAt: string | null;
  closedAt: string | null;
  profile: TenantProfile | null;
  branding: TenantBranding | null;
  sourceAssociationRegistrationId: string | null;
  statusHistory: TenantStatusHistory[];
  /** Empty for associations created before the tax ID was collected. */
  taxId?: string | null;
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

export type TenantLifecycleAction =
  'cancel-setup' | 'suspend' | 'hold' | 'restore' | 'resend-access' | 'close' | 'reactivate';

/** One thing that stops the closing (blocker) or that the platform should know first (warning). */
export interface TenantLifecycleItem {
  code: string;
  count: number;
  message: string;
}

/** Money the platform received for a package but could not put on its term. */
export interface UnappliedPayment {
  eventId: string;
  invoiceId: string;
  subscriptionId: string;
  paidAt: string;
  receivedAt: string;
}

export interface TenantLifecycleView {
  tenantId: string;
  status: TenantStatus;
  version: number;
  /** Suspended by its legal dossier: approving the dossier restores it. */
  suspendedByDossier: boolean;
  suspendedAt: string | null;
  /** Closed before it ever operated; it cannot be reopened. */
  setupCancelled: boolean;
  administrator: {
    accountId: string;
    exists: boolean;
    canSignIn: boolean;
    granted: boolean;
  } | null;
  blockers: TenantLifecycleItem[];
  warnings: TenantLifecycleItem[];
  unappliedPayments: UnappliedPayment[];
  /** Services that did not answer, so their part is missing here. */
  unavailable: string[];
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
  billingInvoiceId: string | null;
  createdAt: string;
  updatedAt: string;
  operation: SubscriptionOperation;
  cancelledAt: string | null;
  paymentVerified: boolean;
  tenantOperational: boolean;
  activatesImmediatelyOnPayment?: boolean;
}

export interface SubscriptionRenewalPreview {
  subscriptionId: string;
  planName: string;
  currentConfiguration: PlanVersionDetail;
  renewalConfiguration: PlanVersionDetail;
  startsAt: string;
  endsAt: string;
  priceChanged: boolean;
  benefitsChanged: boolean;
}

interface QuotaChangeWarning {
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
}

export interface EffectiveEntitlements {
  tenantId: string;
  tenantOperational: boolean;
  evaluatedAt: string;
  features: EffectiveFeature[];
}

interface EffectiveQuota {
  quotaId: string;
  code: string;
  name: string;
  unit: string;
  limitValue: number;
  source: string;
}

export interface EffectiveQuotas {
  tenantId: string;
  tenantOperational: boolean;
  evaluatedAt: string;
  quotas: EffectiveQuota[];
}

// ---- Support ----

export interface SupportRequest {
  supportRequestId: string;
  /** Null for a business owner's request to the platform. */
  tenantId: string | null;
  requesterCompanyId?: string | null;
  recipientTenantId?: string | null;
  recipientName?: string | null;
  requesterAccountId: string;
  channel?: 'AA_TO_SA' | 'BUSINESS_TO_AA' | 'BUSINESS_TO_SA';
  subject: string;
  description: string;
  status: SupportRequestStatus;
  createdAt: string;
  resolvedAt: string | null;
  version: number;
  resolutionText: string | null;
}

export interface SupportRequestListItem {
  supportRequestId: string;
  tenantId: string | null;
  requesterCompanyId?: string | null;
  recipientTenantId?: string | null;
  recipientName?: string | null;
  channel?: 'AA_TO_SA' | 'BUSINESS_TO_AA' | 'BUSINESS_TO_SA';
  subject: string;
  status: SupportRequestStatus;
  createdAt: string;
  resolvedAt: string | null;
  /** Author of the newest reply (system lines left out); null before any reply, absent from the AA inbox. */
  lastAuthorRole?: 'AA' | 'SA' | 'BUSINESS' | null;
  lastMessageAt?: string | null;
}
