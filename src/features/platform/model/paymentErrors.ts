import {
  type AppError,
  changedMessage,
  getErrorMessage,
  normalizeError,
  NOT_FOUND_MESSAGE,
} from '@/core/errors';
const messages: Record<string, string> = {
  TENANT_ON_HOLD: 'Hiệp hội đang tạm dừng hoạt động, chưa thể tạo thanh toán mới.',
  PAYMENT_ACTIVITY_UNAVAILABLE: 'Chưa kiểm tra được trạng thái hoạt động. Vui lòng thử lại sau.',

  PAYOS_ENDPOINT_INVALID: 'Địa chỉ API PayOS trên máy chủ chưa hợp lệ. Liên hệ người vận hành.',
  MERCHANT_CONFIGURATION_CHANGED:
    'Cấu hình đã được người khác cập nhật. Đóng form, tải lại và mở lại để sửa.',
  MERCHANT_ENCRYPTION_UNAVAILABLE:
    'Máy chủ chưa có khóa mã hóa hợp lệ. Liên hệ người vận hành để cấu hình bảo mật.',
  MERCHANT_CREDENTIAL_REQUIRED: 'Vui lòng nhập đủ khóa cho tài khoản nhận tiền.',
  INVALID_MERCHANT_ID: 'Kiểm tra Client ID do PayOS cấp.',
  MERCHANT_PROVIDER_FIELDS_INVALID: 'Thông tin khóa chưa đúng kênh thanh toán đã chọn.',
  MERCHANT_CREDENTIAL_NOT_AVAILABLE:
    'Chưa có khóa kết nối hợp lệ. Hãy thiết lập tài khoản nhận tiền.',
  TENANT_MERCHANT_SCOPE_NOT_CONFIGURED:
    'Cấu hình cũ chưa được gắn riêng cho hiệp hội này. Hãy thiết lập tài khoản nhận tiền tại đây.',
  PLATFORM_PAYOS_CONFIGURATION_NOT_AVAILABLE:
    'Hãy thiết lập tài khoản PayOS trước khi chọn kênh nhận tiền.',
  PAYOS_CREDENTIAL_NOT_CONFIGURED: 'Chưa có khóa PayOS hợp lệ. Hãy lưu tài khoản nhận tiền.',
  PAYOS_CALLBACK_CONFIGURATION_INVALID:
    'Máy chủ chưa có URL quay lại hợp lệ cho PayOS. Liên hệ người vận hành.',
  PAYOS_CREDENTIAL_REJECTED:
    'PayOS không chấp nhận Client ID hoặc API Key này. Kiểm tra lại trong trang quản lý PayOS.',
  PAYOS_CHECKSUM_KEY_REJECTED: 'Checksum Key không khớp với tài khoản PayOS này.',
  PAYOS_BANK_ACCOUNT_UNKNOWN:
    'PayOS chưa cho biết tài khoản ngân hàng nhận tiền. Kiểm tra tài khoản PayOS đã liên kết ngân hàng chưa.',
  PAYOS_UNAVAILABLE: 'Chưa kết nối được PayOS để kiểm tra tài khoản. Vui lòng thử lại sau ít phút.',
  PAYOS_TIMEOUT: 'PayOS phản hồi quá lâu. Vui lòng thử lại sau ít phút.',
  PAYOUT_BANK_MISMATCH:
    'Ngân hàng đã chọn khác với ngân hàng PayOS đang chuyển tiền vào. Chọn đúng ngân hàng đã liên kết với PayOS.',
  PAYOUT_ACCOUNT_NUMBER_MISMATCH:
    'Số tài khoản khác với tài khoản PayOS đang chuyển tiền vào. Nhập đúng số tài khoản đã liên kết với PayOS.',
  INVALID_BANK_BIN: 'Vui lòng chọn ngân hàng nhận tiền.',
  INVALID_BANK_NAME: 'Vui lòng chọn ngân hàng nhận tiền.',
  INVALID_BANK_ACCOUNT_NUMBER: 'Số tài khoản chỉ gồm chữ số (4–40 ký tự).',
  INVALID_ACCOUNT_HOLDER: 'Vui lòng nhập tên chủ tài khoản như trên ngân hàng.',
  PAYOUT_REQUEST_NOT_PENDING: 'Yêu cầu này không còn chờ duyệt. Tải lại để xem trạng thái mới.',
  PAYOUT_ACCOUNT_NOT_FOUND: NOT_FOUND_MESSAGE,
  REVIEW_REASON_REQUIRED:
    'Vui lòng nhập lý do để hiệp hội biết vì sao bị từ chối (ít nhất 3 ký tự).',
  REVIEW_REASON_INVALID: 'Lý do tối đa 1.000 ký tự.',
  CURRENT_PASSWORD_INVALID: 'Mật khẩu hiện tại không đúng.',
  PAYOUT_ACCOUNT_NOT_RECEIVING:
    'Tài khoản này không còn nhận tiền nên không cần khóa. Tải lại để xem trạng thái mới.',
  PAYOUT_ACCOUNT_NOT_LOCKED: 'Tài khoản này không bị khóa. Tải lại để xem trạng thái mới.',
  PAYOUT_ACCOUNT_REPLACED:
    'Hiệp hội đã có tài khoản khác đang nhận tiền nên không mở khóa tài khoản cũ được.',
  MFA_CODE_REQUIRED: 'Tài khoản đã bật xác thực hai lớp. Nhập mã 6 số trong ứng dụng xác thực.',
  MFA_INVALID_CODE:
    'Mã không đúng, đã hết hạn hoặc đã được sử dụng. Vui lòng kiểm tra lại hoặc dùng mã khác.',
  MFA_CODE_REPLAYED:
    'Mã không đúng, đã hết hạn hoặc đã được sử dụng. Vui lòng kiểm tra lại hoặc dùng mã khác.',
  STEP_UP_REQUIRED: 'Phiên xác nhận danh tính đã hết hạn. Nhập lại mật khẩu và gửi lại.',
  STEP_UP_PURPOSE_INVALID:
    'Không xác nhận được danh tính cho thao tác này. Tải lại trang và thử lại.',
};
export function paymentConfigurationError(error: AppError): string {
  return (error.code ? messages[error.code] : undefined) ?? getErrorMessage(error);
}

/** One wording for a paid package or event that cannot start without a receiving account. */
export const payoutAccountMissing = (result: string) =>
  `Chưa có tài khoản nhận tiền đang dùng nên ${result}. Nội dung đã nhập vẫn được lưu. Vui lòng vào Hóa đơn & Thanh toán → Tài khoản nhận tiền để thiết lập.`;

const lifecycleMessages: Record<string, string> = {
  INVOICE_RECEIVER_REQUIRED: 'Chỉ bên nhận tiền của hóa đơn được phép hủy khoản thu này.',
  SUBSCRIPTION_PAYMENT_ALREADY_COLLECTED: 'Đã ghi nhận tiền thanh toán. Không thể hủy hóa đơn này.',
  SUBSCRIPTION_PAYMENT_CANCELLATION_PENDING:
    'Chưa xác nhận đóng đơn PayOS. Hóa đơn chưa bị hủy; vui lòng kiểm tra lại.',
  PAYOS_CANCELLATION_NOT_CONFIRMED:
    'PayOS chưa xác nhận hủy đơn. Kiểm tra lại trạng thái trước khi thử lại.',
  INVOICE_VERSION_CONFLICT: changedMessage('Hóa đơn'),

  PACKAGE_PAYMENT_ALREADY_COLLECTED:
    'Đã có tiền thanh toán. Không thể hủy yêu cầu mua gói; vui lòng liên hệ hiệp hội.',
  TENANT_PAYMENT_CONFIGURATION_NOT_AVAILABLE:
    'Hiệp hội chưa bật tài khoản nhận tiền. Vui lòng liên hệ hiệp hội để được hỗ trợ.',
  TENANT_PAYMENT_CHANNEL_UNSUPPORTED:
    'Kênh nhận tiền của hiệp hội chưa sẵn sàng. Vui lòng liên hệ hiệp hội.',
  PAYER_ON_HOLD:
    'Doanh nghiệp đang bị quản trị nền tảng đình chỉ nên chưa thể bắt đầu thanh toán mới.',
  TENANT_ON_HOLD: 'Hiệp hội đang tạm đình chỉ nên chưa thể bắt đầu thanh toán mới.',
  PAYMENT_ACTIVITY_UNAVAILABLE: 'Chưa kiểm tra được trạng thái hoạt động. Vui lòng thử lại sau.',
  PAYMENT_DEADLINE_EXPIRED:
    'Khoản thanh toán đã hết hạn. Kiểm tra lại trạng thái rồi chọn gói hoặc đăng ký mới.',
  PAYOS_TRANSACTION_TIME_UNAVAILABLE:
    'Chưa lấy được thời điểm chuyển tiền từ PayOS. Vui lòng kiểm tra lại sau.',
  PAYMENT_REQUIRES_RECONCILIATION:
    'Nhà cung cấp đã ghi nhận tiền hoặc giao dịch chưa rõ kết quả. Liên hệ quản trị để đối soát trước khi thanh toán tiếp.',
  PAYMENT_AMOUNT_UNSUPPORTED: 'Số tiền thanh toán phải là số nguyên từ 1.000 đến 50.000.000 đồng.',
  INVALID_RETURN_PATH: 'Đường dẫn quay về từ thanh toán chưa hợp lệ. Tải lại trang và thử lại.',
  PAYOUT_BANK_ACCOUNT_CHANGED:
    'Tài khoản nhận tiền của hiệp hội vừa thay đổi và chưa được BizConnect duyệt. Vui lòng liên hệ hiệp hội.',
};
export function paymentLifecycleError(error: unknown): string | null {
  const normalized = normalizeError(error);
  return normalized.code ? (lifecycleMessages[normalized.code] ?? null) : null;
}
