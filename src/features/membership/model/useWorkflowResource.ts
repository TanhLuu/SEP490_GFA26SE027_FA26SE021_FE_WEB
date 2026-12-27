import { useResource } from '@/shared/hooks/useResource';
export function useWorkflowResource<T>(...args: Parameters<typeof useResource<T>>) {
  const resource = useResource<T>(...args);
  const messages: Record<string, string> = {
    MEMBERSHIP_APPLICATION_ALREADY_EXISTS:
      'Doanh nghiệp đã gửi hồ sơ gia nhập. Vào Hồ sơ gia nhập để xét duyệt.',
    INVALID_APPLICATION_TRANSITION:
      'Hồ sơ này đã được xử lý hoặc doanh nghiệp đã rút. Tải lại để xem trạng thái mới nhất.',
    COMPANY_NOT_ACTIVE: 'Doanh nghiệp đang bị nền tảng đình chỉ nên chưa thực hiện được.',
    APPLICATION_EXPIRED:
      'Yêu cầu đã quá hạn xét duyệt 30 ngày. Doanh nghiệp có thể gửi yêu cầu mới.',
    MEMBERSHIP_ALREADY_EXISTS:
      'Doanh nghiệp đã là hội viên của hiệp hội. Xem trong Danh sách hội viên.',
    MEMBERSHIP_PAYMENT_IN_PROGRESS:
      'Doanh nghiệp còn khoản mua gói chưa thanh toán. Vào Lịch sử gói hủy khoản đó hoặc chờ doanh nghiệp thanh toán, rồi thử lại.',
    INVALID_MEMBERSHIP_TRANSITION:
      'Trạng thái hội viên đã thay đổi hoặc thao tác không còn phù hợp. Hãy tải lại.',
    PACKAGE_CYCLE_IMMUTABLE: 'Chu kỳ của gói đã được cố định. Hãy tạo gói mới nếu cần chu kỳ khác.',
    PACKAGE_CODE_ALREADY_EXISTS: 'Mã gói này đã được dùng cho một gói khác. Hãy nhập mã khác.',
    PAYOUT_ACCOUNT_REQUIRED:
      'Chưa có tài khoản nhận tiền đang dùng nên chưa mở bán được gói. Vào Hóa đơn & Thanh toán → Tài khoản nhận tiền để thiết lập.',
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
      'Doanh nghiệp đã thanh toán khoản này nên không hủy được. Tải lại để xem gói mới nhất.',
    INVALID_PACKAGE_PRICE: 'Giá gói phải là số nguyên từ 1.000 đến 50.000.000 đồng.',
    PACKAGE_PAYMENT_AMOUNT_UNSUPPORTED:
      'Số tiền sau khuyến mãi phải là số nguyên từ 1.000 đến 50.000.000 đồng để thanh toán qua PayOS. Liên hệ hiệp hội điều chỉnh gói.',
    INVALID_PACKAGE_CYCLE: 'Chọn chu kỳ theo tháng hoặc theo năm.',
    INVALID_PACKAGE_ALLOWANCE:
      'Hạn mức phải là số nguyên không âm. Số câu hỏi AI bắt buộc nhập, nhập 0 nếu không cho dùng.',
    AI_ASSISTANT_NOT_INCLUDED:
      'Gói dịch vụ của hiệp hội không có Trợ lý AI. Nhập 0 cho số câu hỏi AI rồi lưu lại.',
    PAID_MEMBERSHIP_TERM_REQUIRED:
      'Chưa xác minh được kỳ gói đã thanh toán còn hiệu lực. Kiểm tra lại thanh toán trước khi khôi phục.',

    MEMBERSHIP_QUOTA_EXCEEDED:
      'Đã đạt hạn mức hội viên của gói, kể cả chỗ giữ cho hồ sơ chờ thanh toán.',
    PLATFORM_QUOTA_UNAVAILABLE: 'Chưa xác minh được hạn mức từ Platform. Vui lòng thử lại sau.',
    PLATFORM_OPERATIONAL_ACCESS_DENIED:
      'Hiệp hội đang tạm đình chỉ hoặc gói nền tảng đã hết hạn nên chưa làm được việc này.',
    SCHEDULED_PACKAGE_PURCHASE_EXISTS:
      'Đã có kỳ trả trước. Kỳ này tự bắt đầu khi kỳ hiện tại kết thúc; bạn có thể mua thêm sau đó.',
    RENEWAL_PREVIEW_CHANGED:
      'Gói hoặc kỳ đăng ký đã thay đổi. Tải lại thông tin gia hạn trước khi xác nhận.',
    PACKAGE_RENEWAL_UNAVAILABLE: 'Gói hiện tại đã ngừng bán. Chọn đổi gói khác.',
    PACKAGE_CHANGE_NOT_ALLOWED:
      'Chỉ đổi ngay khi có kỳ hội viên đang hoạt động. Tải lại trạng thái mới nhất.',
    USE_RENEWAL_OR_CHANGE_PLAN: 'Chọn Gia hạn hoặc Đổi gói ngay cho kỳ đang sử dụng.',
    BUSINESS_REGISTRATION_NOT_APPROVED:
      'Doanh nghiệp cần được quản trị nền tảng duyệt hồ sơ trước khi gia nhập hiệp hội.',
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
