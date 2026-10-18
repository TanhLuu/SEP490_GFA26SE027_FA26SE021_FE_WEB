import type { AppError, ErrorCategory } from './AppError';

const CATEGORY_MESSAGES: Record<ErrorCategory, string> = {
  validation: 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.',
  unauthorized: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.',
  forbidden: 'Bạn không có quyền thực hiện thao tác này.',
  not_found: 'Không tìm thấy dữ liệu yêu cầu.',
  conflict: 'Dữ liệu đã thay đổi hoặc đã tồn tại. Vui lòng tải lại và thử lại.',
  locked: 'Tài khoản đang tạm thời bị khóa. Vui lòng thử lại sau.',
  rate_limited: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  network: 'Mất kết nối mạng. Vui lòng kiểm tra lại.',
  server: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
  unexpected: 'Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.',
};

/** Generic, category-level message. Features may provide code-specific copy before falling back. */
export function getErrorMessage(error: AppError): string {
  if (error.code === 'PLAN_PRICE_OUT_OF_RANGE' || error.code === 'PACKAGE_PRICE_OUT_OF_RANGE')
    return 'Giá gói phải là số nguyên từ 1.000 đến 50.000.000 đồng.';
  if (error.code === 'PROMOTION_PRICE_OUT_OF_RANGE')
    return 'Giá sau khuyến mãi phải từ 1.000 đến 50.000.000 đồng.';
  if (error.category === 'rate_limited' && error.retryAfterSeconds) {
    return `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${error.retryAfterSeconds} giây.`;
  }
  return CATEGORY_MESSAGES[error.category];
}
