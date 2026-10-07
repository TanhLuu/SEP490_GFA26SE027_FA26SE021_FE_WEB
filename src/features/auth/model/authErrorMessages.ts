import { getErrorMessage, normalizeError, type AppError } from '@/core/errors';

/** Vietnamese copy for IAM ProblemDetails `code` values used by the authentication flows. */
const AUTH_CODE_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  EMAIL_VERIFICATION_REQUIRED:
    'Tài khoản chưa xác thực email. Vui lòng xác thực trước khi đăng nhập.',
  ACCOUNT_LOCKED: 'Tài khoản đang bị khóa. Vui lòng liên hệ quản trị viên.',
  ACCOUNT_TEMPORARILY_LOCKED:
    'Tài khoản tạm thời bị khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau.',
  ACCOUNT_SUSPENDED: 'Tài khoản đang bị tạm ngưng. Vui lòng liên hệ quản trị viên.',
  ACCOUNT_DEACTIVATED: 'Tài khoản đã ngừng hoạt động.',
  DEVICE_REVOKED: 'Thiết bị này đã bị thu hồi quyền truy cập.',
  EMAIL_ALREADY_REGISTERED: 'Email này đã được sử dụng để đăng ký.',
  INVALID_EMAIL: 'Email không hợp lệ.',
  INVALID_DISPLAY_NAME: 'Họ và tên không hợp lệ.',
  INVALID_PHONE: 'Số điện thoại không hợp lệ.',
  PASSWORD_TOO_SHORT: 'Mật khẩu quá ngắn.',
  PASSWORD_TOO_LONG: 'Mật khẩu quá dài.',
  PASSWORD_REQUIRES_UPPERCASE: 'Mật khẩu cần có chữ in hoa.',
  PASSWORD_REQUIRES_LOWERCASE: 'Mật khẩu cần có chữ thường.',
  PASSWORD_REQUIRES_DIGIT: 'Mật khẩu cần có chữ số.',
  PASSWORD_REQUIRES_NON_ALPHANUMERIC: 'Mật khẩu cần có ký tự đặc biệt.',
  INVALID_ACTION_TOKEN: 'Liên kết hoặc mã không hợp lệ, đã được sử dụng hoặc đã hết hạn.',
  INVITATION_INVALID:
    'Lời mời không hợp lệ, đã hết hạn hoặc đã được thay thế. Vui lòng yêu cầu lời mời mới.',
  INVITATION_EMAIL_MISMATCH: 'Vui lòng đăng nhập bằng đúng email được mời.',
  ROLE_ALREADY_ASSIGNED: 'Tài khoản đã có vai trò đang hoạt động. Vui lòng liên hệ người mời.',
  MFA_INVALID_CODE: 'Mã xác thực không đúng. Vui lòng thử lại.',
  MFA_CODE_REPLAYED: 'Mã này đã được sử dụng. Vui lòng chờ mã mới.',
  MFA_RECOVERY_CODE_INVALID: 'Mã khôi phục không đúng hoặc đã được sử dụng.',
  MFA_CHALLENGE_INVALID: 'Phiên xác thực đã hết hạn. Vui lòng đăng nhập lại.',
  MFA_CHALLENGE_ALREADY_COMPLETED: 'Phiên xác thực đã được hoàn tất. Vui lòng đăng nhập lại.',
  MFA_SETUP_NOT_FOUND: 'Phiên thiết lập đã hết hạn. Vui lòng bắt đầu lại.',
  VALIDATION_ERROR: 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.',
};

/** Codes after which the pending MFA challenge cannot be used any more. */
export const TERMINAL_CHALLENGE_CODES: ReadonlySet<string> = new Set([
  'MFA_CHALLENGE_INVALID',
  'MFA_CHALLENGE_ALREADY_COMPLETED',
]);

export function toAuthError(error: unknown): AppError {
  return normalizeError(error);
}

export function getAuthErrorMessage(error: AppError): string {
  return (error.code && AUTH_CODE_MESSAGES[error.code]) || getErrorMessage(error);
}

export type AuthFormField = 'email' | 'password' | 'displayName' | 'phone';

/** Maps IAM validation codes to the form field they describe, so the message renders inline. */
export function fieldForErrorCode(code: string | undefined): AuthFormField | null {
  if (!code) return null;
  if (code === 'INVALID_EMAIL' || code === 'EMAIL_ALREADY_REGISTERED') return 'email';
  if (code === 'INVALID_DISPLAY_NAME') return 'displayName';
  if (code === 'INVALID_PHONE') return 'phone';
  if (code.startsWith('PASSWORD_')) return 'password';
  return null;
}
