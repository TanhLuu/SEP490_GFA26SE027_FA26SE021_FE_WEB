import { useResource } from '@/shared/hooks/useResource';
export function useWorkflowResource<T>(...args: Parameters<typeof useResource<T>>) {
  const resource = useResource<T>(...args);
  const messages: Record<string, string> = {
    MEMBERSHIP_APPLICATION_ALREADY_EXISTS: 'Đã có yêu cầu gia nhập. Mở Yêu cầu đã gửi để theo dõi.',
    MEMBERSHIP_ALREADY_EXISTS: 'Doanh nghiệp đã tham gia hiệp hội. Xem gói hiện tại để tiếp tục.',
    MEMBERSHIP_PAYMENT_IN_PROGRESS:
      'Còn khoản mua gói đang xử lý. Hoàn tất hoặc hủy thanh toán rồi tải lại trước khi thay đổi hội viên.',
    INVALID_MEMBERSHIP_TRANSITION:
      'Trạng thái hội viên đã thay đổi hoặc thao tác không còn phù hợp. Hãy tải lại.',
    PACKAGE_CYCLE_IMMUTABLE: 'Chu kỳ của gói đã được cố định. Hãy tạo gói mới nếu cần chu kỳ khác.',
    PACKAGE_OFFER_NOT_AVAILABLE:
      'Gói đã ngừng bán hoặc có phiên bản mới. Tải lại danh sách trước khi chọn.',
    PENDING_PACKAGE_PURCHASE_EXISTS:
      'Đã có yêu cầu mua gói chờ thanh toán. Hoàn tất yêu cầu đó trước.',
    EXISTING_MEMBERSHIP_INVOICE_REQUIRES_PAYMENT:
      'Hội viên còn hóa đơn cũ chưa thanh toán. Hoàn tất hóa đơn hiện có trước.',
    PACKAGE_BENEFIT_NOT_OFFERED:
      'Có quyền lợi đã ngừng bán nên không thể thêm hoặc đổi hạn mức. Tải lại trang rồi lưu lại.',
    PACKAGE_PRICE_OUT_OF_RANGE: 'Giá gói phải là số nguyên từ 1.000 đến 50.000.000 đồng.',
    PROMOTION_PRICE_OUT_OF_RANGE: 'Giá sau khuyến mãi phải từ 1.000 đến 50.000.000 đồng.',
    PACKAGE_PAYMENT_CANCELLATION_PENDING:
      'Cổng thanh toán chưa xác nhận đóng giao dịch. Vui lòng thử lại sau ít phút.',
    BILLING_RULE_UNAVAILABLE:
      'Chưa xác minh được giao dịch với cổng thanh toán của hiệp hội. Kiểm tra cấu hình nhận tiền PayOS rồi thử lại.',
    PACKAGE_PAYMENT_ALREADY_COLLECTED:
      'Đã có tiền thanh toán. Không thể hủy khoản mua hoặc rời hiệp hội; vui lòng liên hệ hiệp hội.',
    INVALID_PACKAGE_PRICE: 'Giá gói phải là số nguyên từ 1.000 đến 50.000.000 đồng.',
    PACKAGE_PAYMENT_AMOUNT_UNSUPPORTED:
      'Số tiền sau khuyến mãi phải là số nguyên từ 1.000 đến 50.000.000 đồng để thanh toán qua PayOS. Liên hệ hiệp hội điều chỉnh gói.',
    INVALID_PACKAGE_CYCLE: 'Chọn chu kỳ theo tháng hoặc theo năm.',
    INVALID_PACKAGE_ALLOWANCE:
      'Hạn mức phải là số nguyên không âm. Để trống để dùng giá trị mặc định của gói.',
    AI_QUESTIONS_EXCEED_SAAS_LIMIT:
      'Số câu hỏi AI vượt hạn mức gói dịch vụ của hiệp hội. Giảm hạn mức rồi lưu lại.',
    PAID_MEMBERSHIP_TERM_REQUIRED:
      'Chưa xác minh được kỳ gói đã thanh toán còn hiệu lực. Kiểm tra lại thanh toán trước khi khôi phục.',

    MEMBERSHIP_QUOTA_EXCEEDED:
      'Đã đạt hạn mức hội viên của gói, kể cả chỗ giữ cho hồ sơ chờ thanh toán.',
    PLATFORM_QUOTA_UNAVAILABLE: 'Chưa xác minh được hạn mức từ Platform. Vui lòng thử lại sau.',
    PLATFORM_OPERATIONAL_ACCESS_DENIED: 'Hiệp hội hoặc gói dịch vụ chưa hoạt động.',
    SCHEDULED_PACKAGE_PURCHASE_EXISTS:
      'Đã có kỳ tiếp theo chờ áp dụng. Bạn có thể áp dụng kỳ đã thanh toán ngay trước khi mua thêm.',
    RENEWAL_PREVIEW_CHANGED:
      'Gói hoặc kỳ đăng ký đã thay đổi. Tải lại thông tin gia hạn trước khi xác nhận.',
    PACKAGE_RENEWAL_UNAVAILABLE: 'Gói hiện tại đã ngừng bán. Chọn đổi gói khác.',
    PACKAGE_CHANGE_NOT_ALLOWED:
      'Chỉ đổi ngay khi có kỳ hội viên đang hoạt động. Tải lại trạng thái mới nhất.',
    EARLIEST_PREPAID_PACKAGE_REQUIRED:
      'Áp dụng kỳ trả trước gần nhất trước, các kỳ sau sẽ được giữ đủ thời lượng.',
    PAID_PACKAGE_REQUIRED: 'Chưa xác minh được kỳ gói đã thanh toán để áp dụng ngay.',
    USE_RENEWAL_OR_CHANGE_PLAN: 'Chọn Gia hạn hoặc Đổi gói ngay cho kỳ đang sử dụng.',
    BUSINESS_REGISTRATION_NOT_APPROVED:
      'Doanh nghiệp cần được Super Admin duyệt hồ sơ trước khi gia nhập hiệp hội.',
    MEMBERSHIP_FEE_CONFIGURATION_REQUIRED:
      'Hiệp hội chưa có cấu hình phí hiệu lực. Hồ sơ chưa được duyệt.',
    DOCUMENT_BINARY_MISSING: 'Tệp tài liệu không còn khả dụng. Vui lòng tải lại.',
    INVOICE_NOT_PAYABLE: 'Khoản phí hiện chưa đủ điều kiện thanh toán.',
    ACTIVE_CHARGE_PERIOD_OVERLAP:
      'Khoảng phí đang hoạt động trùng với cấu hình khác. Kiểm tra lại thời gian.',
    HISTORICAL_PRICE_IMMUTABLE: 'Giá đã có hiệu lực không thể sửa. Tạo quy tắc cho kỳ tiếp theo.',
  };
  return { ...resource, message: resource.error?.code ? messages[resource.error.code] : undefined };
}
