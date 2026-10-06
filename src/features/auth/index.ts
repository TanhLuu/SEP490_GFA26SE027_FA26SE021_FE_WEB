export { authPaths } from './authPaths';
export { authGuestRoutes, authPublicRoutes } from './routes';

// Building blocks shared with account self-service (same IAM password/MFA policies).
export { PasswordRequirements } from './components/PasswordRequirements';
export { RecoveryCodesPanel } from './components/RecoveryCodesPanel';
export { groupManualKey, useQrDataUrl } from './hooks/useQrDataUrl';
export { getAuthErrorMessage, toAuthError } from './model/authErrorMessages';
export {
  hasErrors,
  validateDisplayName,
  validateNewPassword,
  validatePasswordConfirmation,
  validatePhone,
  validateTotpCode,
  type FieldErrors,
} from './model/validation';
