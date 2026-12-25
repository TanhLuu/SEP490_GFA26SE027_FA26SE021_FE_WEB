import { getErrorMessage, type AppError } from '@/core/errors';
const messages: Record<string, string> = {
  ASSOCIATION_ADMIN_REQUIRED:
    'Chỉ quản trị hiệp hội được quản lý quyền nhân sự trong hiệp hội mình.',
  LAST_SUPER_ADMIN_PROTECTED: 'Phải giữ ít nhất một quản trị viên nền tảng đang hoạt động.',
  LAST_SUPER_ADMIN: 'Phải giữ ít nhất một quản trị viên nền tảng đang hoạt động.',
  CANNOT_CHANGE_OWN_ADMIN_STATE: 'Không thể khóa chính tài khoản quản trị đang sử dụng.',
  SYSTEM_ROLE_IMMUTABLE: 'Vai trò hệ thống do BizConnect quản lý, không chỉnh sửa được.',
  INVALID_ROLE_OWNER_SCOPE: 'Chỉ hiệp hội mới tạo được vai trò nhân sự của mình.',
  ACCOUNT_HAS_ACTIVE_ROLE: 'Tài khoản đã có vai trò hoạt động. Không thể gán thêm vai trò.',
  ACTIVE_ROLE_ASSIGNMENT_EXISTS: 'Tài khoản đã có vai trò hoạt động.',
  ACCOUNT_NOT_ELIGIBLE:
    'Tài khoản đang bị khóa hoặc ngừng hoạt động nên chưa làm được thao tác này.',
  PERMISSION_NOT_ASSIGNABLE:
    'Vai trò này chứa quyền chỉ Quản trị hiệp hội được giữ. Hãy chỉnh lại vai trò rồi thử lại.',
  PERMISSION_SCOPE_MISMATCH: 'Có quyền không dùng được trong hiệp hội. Hãy chọn lại quyền.',
  MFA_REQUIRED: 'Cần đăng nhập lại bằng xác thực hai lớp để thực hiện thao tác.',
  INVALID_ACCOUNT_STATE_TRANSITION: 'Trạng thái hiện tại không cho phép thao tác này.',
  ROLE_CODE_ALREADY_EXISTS: 'Vai trò vừa được tạo trùng lúc; thử lại.',
  ROLE_NAME_ALREADY_EXISTS: 'Hiệp hội đã có vai trò cùng tên. Đặt tên khác.',
  ROLE_IN_USE:
    'Vai trò còn nhân sự đang giữ. Đổi vai trò cho họ ở trang Nhân sự trước khi ngừng sử dụng.',
  STAFF_ROLE_EMPTY: 'Vai trò chưa có quyền. Hãy thêm quyền hoặc chọn vai trò khác.',
  ROLE_PERMISSIONS_REQUIRED: 'Vai trò đang có nhân sự giữ nên phải còn ít nhất 1 quyền.',
  STAFF_ROLE_UNCHANGED: 'Nhân sự đang giữ vai trò này. Chọn vai trò khác.',
  STAFF_EMAIL_UNCHANGED: 'Email mới trùng email hiện tại.',
  EMAIL_ALREADY_REGISTERED: 'Email này đã có tài khoản BizConnect. Dùng email khác cho nhân sự.',
  STAFF_ALREADY_ACTIVATED:
    'Nhân sự đã tự đặt mật khẩu nên không cấp lại mật khẩu tạm hay đổi email được. Họ có thể dùng “Quên mật khẩu”.',
  MFA_NOT_ENABLED: 'Tài khoản này chưa bật xác thực hai lớp nên không cần đặt lại.',
  STAFF_MFA_RESET_FORBIDDEN:
    'Đây là nhân sự của hiệp hội. Quản trị hiệp hội đặt lại xác thực hai lớp ở trang Nhân sự.',
  SUPER_ADMIN_MFA_RESET_FORBIDDEN:
    'Tài khoản quản trị nền tảng chỉ được đặt lại bằng lệnh trên máy chủ.',
  STAFF_ROLE_INVALID: 'Vai trò nhân sự không tồn tại hoặc không còn hoạt động.',
  STAFF_ACCOUNT_NOT_FOUND: 'Không tìm thấy nhân sự trong hiệp hội.',
  STAFF_HANDOVER_FORBIDDEN:
    'Đây là nhân sự của hiệp hội. Hiệp hội tự thu hồi quyền người cũ và thêm người mới ở trang Nhân sự.',
  ROLE_ALREADY_ASSIGNED:
    'Tài khoản đang giữ một vai trò khác trên BizConnect nên không cấp thêm được.',
  CONCURRENCY_CONFLICT: 'Dữ liệu đã thay đổi. Hãy tải lại trang trước khi tiếp tục.',
};
export const governanceError = (error: AppError) =>
  messages[error.code ?? ''] ?? getErrorMessage(error);
