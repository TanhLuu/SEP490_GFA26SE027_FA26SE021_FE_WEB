import { getErrorMessage, normalizeError, type AppError } from '@/core/errors';
const messages: Record<string, string> = {
  TENANT_ON_HOLD: 'Hiệp hội đang tạm dừng hoạt động, chưa thể tạo thanh toán mới.',
  PAYMENT_ACTIVITY_UNAVAILABLE: 'Chưa kiểm tra được trạng thái hoạt động. Vui lòng thử lại sau.',

  PAYOS_ENDPOINT_INVALID: 'Địa chỉ API PayOS trên máy chủ chưa hợp lệ. Liên hệ người vận hành.',
  MERCHANT_CONFIGURATION_CHANGED:
    'Cấu hình đã được người khác cập nhật. Đóng form, tải lại và mở lại để sửa.',
  MERCHANT_ENCRYPTION_UNAVAILABLE:
    'Máy chủ chưa có khóa mã hóa hợp lệ. Liên hệ người vận hành để cấu hình bảo mật.',
  MERCHANT_CREDENTIAL_REQUIRED: 'Nhập đủ khóa cho tài khoản nhận tiền.',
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
};
export function paymentConfigurationError(error: AppError): string {
  return (error.code ? messages[error.code] : undefined) ?? getErrorMessage(error);
}

const lifecycleMessages: Record<string, string> = {
  INVOICE_RECEIVER_REQUIRED: 'Chỉ bên nhận tiền của hóa đơn được phép hủy khoản thu này.',
  SUBSCRIPTION_PAYMENT_ALREADY_COLLECTED: 'Đã ghi nhận tiền thanh toán. Không thể hủy hóa đơn này.',
  SUBSCRIPTION_PAYMENT_CANCELLATION_PENDING:
    'Chưa xác nhận đóng đơn PayOS. Hóa đơn chưa bị hủy; vui lòng kiểm tra lại.',
  PAYOS_CANCELLATION_NOT_CONFIRMED:
    'PayOS chưa xác nhận hủy đơn. Kiểm tra lại trạng thái trước khi thử lại.',
  INVOICE_VERSION_CONFLICT: 'Hóa đơn vừa thay đổi. Tải lại trạng thái trước khi thực hiện.',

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
};
export function paymentLifecycleError(error: unknown): string | null {
  const normalized = normalizeError(error);
  return normalized.code ? (lifecycleMessages[normalized.code] ?? null) : null;
}
