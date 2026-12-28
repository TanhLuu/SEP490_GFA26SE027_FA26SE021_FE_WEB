// Platform & Tenant kernel: API clients, contracts, labels and billing primitives shared by every
// feature. The Super Admin console lives in platformAdmin; support requests in support.
export { platformApi, type PageQuery } from './api/platformApi';
export { billingApi, type BillingScope } from './api/billingApi';
export type * from './model/contracts';
export type * from './model/billingContracts';
export * from './model/labels';
export * from './model/billingLabels';
export {
  isUnknownOutcome,
  platformErrorMessage,
  type PlatformErrorContext,
} from './model/platformErrors';
export { useResourceAction } from './model/useResourceAction';
export { isSafePayUrl, paymentAttempts } from './model/paymentAttempts';
export { ActionFeedbackAlert } from './components/ActionFeedbackAlert';
export { legalApi } from './api/legalApi';
export { LegalRequestNotice } from './components/LegalRequestNotice';
export { tenantChangeApi } from './api/tenantChangeApi';
export { LegalDossierPanel, SubmittedDocumentsTable } from './components/LegalDossierPanel';
export {
  TenantAttachmentList,
  TenantProfileHistory,
  TenantProposalTable,
} from './components/TenantChangeShared';
export { TenantFeatureSettingsPanel } from './components/TenantFeatureSettingsPanel';
export { OnboardingProgressPanel } from './components/OnboardingProgressPanel';
export { onboardingStep } from './model/onboarding';
export { TermSummary } from './components/TermSummary';
export {
  isOpenLegal,
  legalBadge,
  legalDates,
  legalKind,
  legalTitle,
  legalStepTitle,
  openLegalRequest,
  type LegalQueueItem,
  type LegalScope,
  type LegalVerificationStatus,
  type LegalVerificationView,
} from './model/legalVerification';
export type { PayOsIntentFacts } from './model/payOsContracts';
export {
  isSupportedPaymentAmount,
  paymentAttemptFinished,
  safePaymentReturnPath,
} from './model/paymentAttemptStore';
export {
  paymentConfigurationError,
  paymentLifecycleError,
  payoutAccountMissing,
} from './model/paymentErrors';
export {
  isOpenTenantChange,
  LEGAL_CHANGE_NEEDS_DOCUMENTS,
  NOTHING_CHANGED,
  proposedFields,
  tenantChangeStatus,
  tenantVerifiedFields,
  type AssociationDocumentType,
  type TenantChangeInput,
  type TenantChangeRequestView,
  type TenantVerifiedField,
} from './model/tenantChangeRequests';
