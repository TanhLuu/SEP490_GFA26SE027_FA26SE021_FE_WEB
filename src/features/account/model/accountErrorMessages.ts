import type { AppError } from '@/core/errors';
import { getAuthErrorMessage } from '@/features/auth';

/** Vietnamese copy for IAM codes returned by the self-service endpoints. */
const ACCOUNT_CODE_MESSAGES: Record<string, string> = {
  CURRENT_PASSWORD_INVALID: 'Mật khẩu hiện tại không đúng.',
  PASSWORD_UNCHANGED: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
  ACCOUNT_NOT_ELIGIBLE: 'Tài khoản hiện không thể thực hiện thao tác này.',
  RESOURCE_NOT_FOUND: 'Mục này không còn tồn tại. Vui lòng tải lại danh sách.',
  RECOVERY_CODES_MISSING:
    'IAM không trả về mã khôi phục mới. Không thể hiển thị mã; vui lòng thử tạo lại sau.',
  MFA_ALREADY_ENABLED: 'Xác thực hai lớp đã được bật cho tài khoản.',
  MFA_NOT_ENABLED: 'Xác thực hai lớp chưa được bật.',
  MFA_SETUP_NOT_FOUND: 'Phiên thiết lập đã hết hạn. Vui lòng bắt đầu lại.',
  MFA_REAUTHENTICATION_REQUIRED: 'Vui lòng xác minh lại bằng mã từ ứng dụng xác thực.',
  MFA_REQUIRED_BY_POLICY:
    'Không thể tắt xác thực hai lớp vì tài khoản của bạn bắt buộc sử dụng tính năng này.',
};

export function getAccountErrorMessage(error: AppError): string {
  return (error.code && ACCOUNT_CODE_MESSAGES[error.code]) || getAuthErrorMessage(error);
}
