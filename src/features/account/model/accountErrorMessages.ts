import type { AppError } from '@/core/errors';
import { getAuthErrorMessage } from '@/features/auth';

/** Vietnamese copy for IAM codes returned by the self-service endpoints. */
const ACCOUNT_CODE_MESSAGES: Record<string, string> = {
  CURRENT_PASSWORD_INVALID: 'Mật khẩu hiện tại không đúng.',
  PASSWORD_UNCHANGED: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
  ACCOUNT_NOT_ELIGIBLE: 'Tài khoản hiện không thể thực hiện thao tác này.',
  RESOURCE_NOT_FOUND: 'Mục này không còn tồn tại. Vui lòng tải lại danh sách.',
  RECOVERY_CODES_MISSING:
    'Chưa nhận được mã khôi phục mới và mã cũ có thể đã hết tác dụng. Vui lòng tạo lại.',
  MFA_ALREADY_ENABLED: 'Xác thực hai lớp đã được bật cho tài khoản.',
  MFA_NOT_ENABLED: 'Xác thực hai lớp chưa được bật.',
  MFA_SETUP_NOT_FOUND: 'Phiên thiết lập đã hết hạn. Vui lòng bắt đầu lại.',
  MFA_REAUTHENTICATION_REQUIRED:
    'Đã quá 10 phút kể từ lần xác thực hai lớp gần nhất. Hãy đóng và bắt đầu lại.',
  MFA_REQUIRED_BY_POLICY:
    'Không thể tắt xác thực hai lớp vì tài khoản của bạn bắt buộc sử dụng tính năng này.',
};

export function getAccountErrorMessage(error: AppError): string {
  return (error.code && ACCOUNT_CODE_MESSAGES[error.code]) || getAuthErrorMessage(error);
}
