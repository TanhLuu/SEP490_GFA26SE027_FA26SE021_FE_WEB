import { getErrorMessage, type AppError } from '@/core/errors';
const messages: Record<string, string> = {
  ASSOCIATION_ADMIN_REQUIRED: 'Chỉ quản trị hiệp hội được quản lý quyền nhân sự trong hiệp hội mình.',
  LAST_SUPER_ADMIN_PROTECTED: 'Không thể vô hiệu hóa quản trị viên cuối cùng.',
  LAST_SUPER_ADMIN: 'Không thể vô hiệu hóa quản trị viên cuối cùng.',
  CANNOT_CHANGE_OWN_ADMIN_STATE: 'Không thể vô hiệu hóa chính tài khoản quản trị đang sử dụng.',
  SYSTEM_ROLE_IMMUTABLE: 'Vai trò SYSTEM được quản lý bởi provisioning, không chỉnh sửa tại đây.',
  INVALID_ROLE_OWNER_SCOPE: 'CUSTOM role chỉ thuộc TENANT.',
  ACCOUNT_HAS_ACTIVE_ROLE: 'Tài khoản đã có vai trò hoạt động. Không thể gán thêm vai trò.',
  ACTIVE_ROLE_ASSIGNMENT_EXISTS: 'Tài khoản đã có vai trò hoạt động.',
  ACCOUNT_NOT_ELIGIBLE: 'Tài khoản chưa đủ điều kiện nhận quyền.',
  PERMISSION_NOT_ASSIGNABLE: 'Quyền này không được phép ủy quyền cho CUSTOM role.',
  PERMISSION_SCOPE_MISMATCH: 'Quyền không phù hợp với phạm vi được chọn.',
  MFA_REQUIRED: 'Cần hoàn tất MFA và đăng nhập lại để thực hiện thao tác.',
  INVITATION_RESEND_COOLDOWN: 'Chưa hết thời gian chờ gửi lại lời mời.',
  INVITATION_ALREADY_PENDING: 'Đã có lời mời đang chờ cho tài khoản và vai trò này.',
  INVALID_ACCOUNT_STATE_TRANSITION: 'Trạng thái hiện tại không cho phép thao tác này.',
  ROLE_CODE_ALREADY_EXISTS: 'Mã vai trò đã tồn tại trong hiệp hội.',
  ROLE_ALREADY_ASSIGNED: 'Tài khoản đã có một vai trò hoạt động. Backend không cho gán thêm.',
  CONCURRENCY_CONFLICT: 'Dữ liệu đã thay đổi. Không gửi lại thao tác cũ.',
};
export const governanceError = (error: AppError) =>
  messages[error.code ?? ''] ?? getErrorMessage(error);
