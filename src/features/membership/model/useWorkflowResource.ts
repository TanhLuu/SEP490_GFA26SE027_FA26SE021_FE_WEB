import { useResource } from '@/shared/hooks/useResource';
export function useWorkflowResource<T>(...args: Parameters<typeof useResource<T>>) {
  const resource = useResource<T>(...args);
  const messages: Record<string, string> = {
    MEMBERSHIP_QUOTA_EXCEEDED:
      'Đã đạt hạn mức hội viên của gói, kể cả chỗ giữ cho hồ sơ chờ thanh toán.',
    PLATFORM_QUOTA_UNAVAILABLE: 'Chưa xác minh được hạn mức từ Platform. Vui lòng thử lại sau.',
    PLATFORM_OPERATIONAL_ACCESS_DENIED: 'Hiệp hội hoặc gói dịch vụ chưa hoạt động.',
    FINANCIAL_RECALCULATION_CONTRACT_DEFERRED:
      'Đổi hạng có phí chưa khả dụng. Hệ thống chưa hỗ trợ tính lại phí hoặc phân bổ theo thời gian.',
    REQUIRED_INFORMATION_MISSING: 'Vui lòng trả lời các yêu cầu bắt buộc.',
    REQUIRED_DOCUMENT_MISSING: 'Cần tải tệp tài liệu gắn với yêu cầu bắt buộc.',
    BUSINESS_REGISTRATION_CERTIFICATE_REQUIRED: 'Cần giấy chứng nhận đăng ký doanh nghiệp.',
    MEMBERSHIP_FEE_CONFIGURATION_REQUIRED:
      'Hiệp hội chưa có cấu hình phí hiệu lực. Hồ sơ chưa được duyệt.',
    DOCUMENT_BINARY_MISSING: 'Tệp tài liệu không còn khả dụng. Vui lòng tải lại.',
    OPEN_INFORMATION_REQUESTS: 'Phản hồi mọi yêu cầu bổ sung trước khi gửi lại.',
    INVOICE_NOT_PAYABLE: 'Khoản phí hiện chưa đủ điều kiện thanh toán.',
    ACTIVE_CHARGE_PERIOD_OVERLAP:
      'Khoảng phí đang hoạt động trùng với cấu hình khác. Kiểm tra lại thời gian.',
    HISTORICAL_PRICE_IMMUTABLE: 'Giá đã có hiệu lực không thể sửa. Tạo quy tắc cho kỳ tiếp theo.',
    PENDING_CHANGE_REQUEST_EXISTS: 'Đã có yêu cầu thay đổi đang chờ xử lý.',
  };
  return { ...resource, message: resource.error?.code ? messages[resource.error.code] : undefined };
}
