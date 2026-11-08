export { authPaths } from './authPaths';

// Building blocks shared with account self-service (same IAM password/MFA policies).
export { PasswordRequirements } from './components/PasswordRequirements';
export { RecoveryCodesPanel } from './components/RecoveryCodesPanel';
export { groupManualKey, useQrDataUrl } from './model/useQrDataUrl';
export { getAuthErrorMessage } from './model/authErrorMessages';
export {
  hasErrors,
  validateDisplayName,
  validateNewPassword,
  validatePasswordConfirmation,
  validatePhone,
  validateTotpCode,
  type FieldErrors,
} from './model/validation';
export { AuthExperience } from './components/AuthExperience';
export { RecoveryCodesNotice } from './components/RecoveryCodesNotice';
