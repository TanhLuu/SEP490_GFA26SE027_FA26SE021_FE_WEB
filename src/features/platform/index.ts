// Platform & Tenant domain contracts and SUPER_ADMIN administration. Other features use the API
// client, contracts and labels from here; route modules are imported by the app router directly.
export { platformApi, type PageQuery } from './api/platformApi';
export { billingApi, type BillingScope } from './api/billingApi';
export type * from './model/contracts';
export { SUPPORT_ACCESS_SCOPES } from './model/contracts';
export type * from './model/billingContracts';
export * from './model/labels';
export * from './model/billingLabels';
export {
  DEFAULT_CONFLICT,
  isUnknownOutcome,
  platformErrorMessage,
  UNKNOWN_OUTCOME_MESSAGE,
  type PlatformErrorContext,
} from './model/platformErrors';
export { useResourceAction, type ActionFeedback } from './model/useResourceAction';
export { isSafePayUrl, paymentAttempts, type PaymentAttempt } from './model/paymentAttempts';
export {
  DocumentList,
  InformationRequestList,
  RegistrationFieldsView,
  RegistrationHistoryView,
} from './components/RegistrationViews';
export { ActionFeedbackAlert } from './components/ActionFeedbackAlert';
export { platformAdminNavigation, platformPaths } from './platformPaths';
