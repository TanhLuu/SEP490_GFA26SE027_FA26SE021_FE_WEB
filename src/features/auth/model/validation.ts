/**
 * Client-side checks mirroring IAM validation (AccountValidation, PasswordPolicy with default
 * PasswordPolicyOptions). They give early feedback only; IAM remains authoritative and its error
 * codes are mapped back onto fields in authErrorMessages.ts.
 */

const PASSWORD_MIN_LENGTH = 10;
const PASSWORD_MAX_LENGTH = 128;
const EMAIL_MAX_LENGTH = 320;
const DISPLAY_NAME_MAX_LENGTH = 150;
const PHONE_MAX_LENGTH = 10;
const TOTP_DIGITS = 6;

/** IAM trims and lower-cases emails before lookup and storage. */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validateEmail(value: string): string | undefined {
  const email = normalizeEmail(value);
  if (!email) return 'Vui lòng nhập email.';
  if (email.length > EMAIL_MAX_LENGTH || !/^[^\s@]+@[^\s@]+$/.test(email)) {
    return 'Email không hợp lệ.';
  }
  return undefined;
}

export function validateDisplayName(value: string): string | undefined {
  const name = value.trim();
  if (!name) return 'Vui lòng nhập họ và tên.';
  if (/[\p{Cc}]/u.test(name)) return 'Họ và tên chứa ký tự không hợp lệ.';
  if (name.length > DISPLAY_NAME_MAX_LENGTH) {
    return `Họ và tên tối đa ${DISPLAY_NAME_MAX_LENGTH} ký tự.`;
  }
  return undefined;
}

/** Phone stays optional; supplied values follow the same domestic format as IAM. */
export function validatePhone(value: string): string | undefined {
  const phone = value.trim();
  return phone && (phone.length !== PHONE_MAX_LENGTH || !/^0[0-9]{9}$/.test(phone))
    ? 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng 0.'
    : undefined;
}

export interface PasswordRule {
  id: 'length' | 'uppercase' | 'lowercase' | 'digit' | 'symbol';
  label: string;
  met: boolean;
}

/** Same character classes as IAM PasswordPolicy (ASCII letters/digits; symbol = not letter/digit/space). */
export function evaluatePasswordRules(password: string): PasswordRule[] {
  return [
    {
      id: 'length',
      label: `Từ ${PASSWORD_MIN_LENGTH} đến ${PASSWORD_MAX_LENGTH} ký tự`,
      met: password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH,
    },
    { id: 'uppercase', label: 'Có chữ in hoa (A–Z)', met: /[A-Z]/.test(password) },
    { id: 'lowercase', label: 'Có chữ thường (a–z)', met: /[a-z]/.test(password) },
    { id: 'digit', label: 'Có chữ số (0–9)', met: /[0-9]/.test(password) },
    { id: 'symbol', label: 'Có ký tự đặc biệt', met: /[^\p{L}\p{Nd}\s]/u.test(password) },
  ];
}

export function validateNewPassword(password: string): string | undefined {
  if (!password) return 'Vui lòng nhập mật khẩu.';
  return evaluatePasswordRules(password).every((rule) => rule.met)
    ? undefined
    : 'Mật khẩu chưa đáp ứng đủ yêu cầu bên dưới.';
}

export function validatePasswordConfirmation(
  password: string,
  confirmation: string,
): string | undefined {
  if (!confirmation) return 'Vui lòng nhập lại mật khẩu.';
  return confirmation === password ? undefined : 'Mật khẩu nhập lại không khớp.';
}

/** Login only checks presence; IAM answers INVALID_CREDENTIALS for anything else. */
export function validateLoginPassword(password: string): string | undefined {
  return password ? undefined : 'Vui lòng nhập mật khẩu.';
}

export function validateTotpCode(code: string): string | undefined {
  if (!code) return 'Vui lòng nhập mã xác thực.';
  return new RegExp(`^\\d{${TOTP_DIGITS}}$`).test(code)
    ? undefined
    : `Mã xác thực gồm ${TOTP_DIGITS} chữ số.`;
}

export function validateRecoveryCode(code: string): string | undefined {
  return code.trim() ? undefined : 'Vui lòng nhập mã khôi phục.';
}

/** IAM email-verification / password-reset tokens are 43-character base64url strings. */
export function validateActionToken(token: string): string | undefined {
  const value = token.trim();
  if (!value) return 'Vui lòng nhập mã từ email.';
  return /^[A-Za-z0-9_-]{43}$/.test(value) ? undefined : 'Mã không hợp lệ. Vui lòng kiểm tra lại.';
}

export type FieldErrors<TField extends string> = Partial<Record<TField, string>>;

export function hasErrors<TField extends string>(errors: FieldErrors<TField>): boolean {
  return Object.values(errors).some(Boolean);
}
