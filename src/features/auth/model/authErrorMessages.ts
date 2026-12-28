import { getErrorMessage, normalizeError, type AppError } from '@/core/errors';

/** Email, authenticator and recovery codes share one wording. */
export const INVALID_CODE =
  'Mã không đúng, đã hết hạn hoặc đã được sử dụng. Vui lòng kiểm tra lại hoặc dùng mã khác.';

/** Vietnamese copy for IAM ProblemDetails `code` values used by the authentication flows. */
const AUTH_CODE_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  EMAIL_VERIFICATION_REQUIRED:
    'Tài khoản chưa xác thực email. Vui lòng xác thực trước khi đăng nhập.',
  ACCOUNT_TEMPORARILY_LOCKED:
    'Tài khoản tạm thời bị khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau.',
  ACCOUNT_SUSPENDED: 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.',
  EMAIL_ALREADY_REGISTERED: 'Email này đã có tài khoản BizConnect. Vui lòng dùng email khác.',
  INVALID_EMAIL: 'Email không hợp lệ.',
  INVALID_DISPLAY_NAME: 'Họ và tên không hợp lệ.',
  INVALID_PHONE: 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng 0.',
  PASSWORD_UNCHANGED: 'Mật khẩu mới phải khác mật khẩu tạm.',
  PASSWORD_TOO_SHORT: 'Mật khẩu quá ngắn.',
  PASSWORD_TOO_LONG: 'Mật khẩu quá dài.',
  PASSWORD_REQUIRES_UPPERCASE: 'Mật khẩu cần có chữ in hoa.',
  PASSWORD_REQUIRES_LOWERCASE: 'Mật khẩu cần có chữ thường.',
  PASSWORD_REQUIRES_DIGIT: 'Mật khẩu cần có chữ số.',
  PASSWORD_REQUIRES_NON_ALPHANUMERIC: 'Mật khẩu cần có ký tự đặc biệt.',
  INVALID_ACTION_TOKEN: INVALID_CODE,
  INVALID_VERIFICATION_CODE: INVALID_CODE,
  VERIFICATION_CODE_LOCKED:
    'Bạn đã nhập sai mã quá 5 lần nên mã này không còn dùng được. Hãy gửi lại mã mới.',
  ROLE_ALREADY_ASSIGNED: 'Tài khoản đã có vai trò đang hoạt động. Vui lòng liên hệ quản trị viên.',
  MFA_INVALID_CODE: INVALID_CODE,
  MFA_CODE_REPLAYED: INVALID_CODE,
  MFA_RECOVERY_CODE_INVALID: INVALID_CODE,
  MFA_CHALLENGE_INVALID: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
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
