import { getErrorMessage, type AppError } from '@/core/errors';
const messages: Record<string, string> = {
  MERCHANT_TEST_AUTHENTICATION_FAILED:
    'Nhà cung cấp từ chối xác thực. Kiểm tra mã tài khoản, khóa và môi trường thanh toán.',
  MERCHANT_TEST_SIGNATURE_INVALID:
    'Khóa Checksum Key không xác minh được phản hồi. Kiểm tra lại khóa PayOS.',
  MERCHANT_TEST_TIMEOUT: 'Nhà cung cấp phản hồi quá chậm. Vui lòng thử lại sau.',
  MERCHANT_TEST_UNAVAILABLE: 'Không kết nối được nhà cung cấp. Kiểm tra mạng hoặc thử lại sau.',
  MERCHANT_TEST_RATE_LIMITED: 'Nhà cung cấp đang giới hạn số lần kiểm tra. Vui lòng thử lại sau.',
  MERCHANT_TEST_RESPONSE_INVALID:
    'Phản hồi của nhà cung cấp chưa hợp lệ. Chưa thể xác nhận kết nối.',
  MERCHANT_TEST_REJECTED:
    'Nhà cung cấp từ chối yêu cầu kiểm tra. Kiểm tra thông tin tài khoản và thử lại.',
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
