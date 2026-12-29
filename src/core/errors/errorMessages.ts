import type { AppError, ErrorCategory } from './AppError';

/** One wording for data another person changed first, or that no longer fits the action. */
export function changedMessage(item = 'Dữ liệu'): string {
  return `${item} đã thay đổi hoặc không còn phù hợp. Vui lòng xem lại thông tin mới nhất rồi thử lại.`;
}

/** One wording for data that does not exist or that the account may not see. */
export const NOT_FOUND_MESSAGE = 'Không tìm thấy mục này hoặc bạn không có quyền xem.';

const CATEGORY_MESSAGES: Record<ErrorCategory, string> = {
  validation: 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.',
  unauthorized: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  forbidden: 'Bạn không có quyền thực hiện thao tác này.',
  not_found: NOT_FOUND_MESSAGE,
  conflict: changedMessage(),
  locked: 'Tài khoản đang tạm thời bị khóa. Vui lòng thử lại sau.',
  rate_limited: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  network: 'Mất kết nối mạng. Vui lòng kiểm tra lại.',
  server: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
  unexpected: 'Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.',
};

/** The association itself is stopped: suspended, or its platform plan has expired. */
const ASSOCIATION_STOPPED_CODES = new Set([
  'TENANT_NOT_ACTIVE',
  'PLATFORM_OPERATIONAL_ACCESS_DENIED',
]);

/** Generic, category-level message. Features may provide code-specific copy before falling back. */
export function getErrorMessage(error: AppError): string {
  if (error.code && ASSOCIATION_STOPPED_CODES.has(error.code))
    return 'Hiệp hội đang tạm đình chỉ hoặc gói nền tảng đã hết hạn nên chưa làm được việc này.';
  if (error.code === 'PLAN_PRICE_OUT_OF_RANGE' || error.code === 'PACKAGE_PRICE_OUT_OF_RANGE')
    return 'Giá gói phải là số nguyên từ 1.000 đến 50.000.000 đồng.';
  if (error.code === 'PROMOTION_PRICE_OUT_OF_RANGE')
    return 'Giá sau khuyến mãi phải là số nguyên từ 1.000 đến 50.000.000 đồng.';
  if (error.category === 'rate_limited' && error.retryAfterSeconds) {
    return `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${error.retryAfterSeconds} giây.`;
  }
  return CATEGORY_MESSAGES[error.category];
}
