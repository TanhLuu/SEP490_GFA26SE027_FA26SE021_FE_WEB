import { getErrorMessage, normalizeError, type AppError } from '@/core/errors';
import { paymentLifecycleError } from '@/features/payment/model/paymentConfigurationError';

/**
 * Community & Event errors are ProblemDetails with only `status`/`title`, so the HTTP status is the
 * contract: 400 invalid input, 403 not allowed (or VOTING disabled by Platform), 404 not found or
 * hidden by scope, 409 lifecycle/version/duplicate conflict, 503 a dependency (IAM, Company &
 * Membership, Platform, AI) is temporarily unavailable. 401 is resolved by the HTTP client
 * (one refresh, then sign-out).
 */
export interface CommunityErrorCopy {
  validation?: string;
  forbidden?: string;
  notFound?: string;
  conflict?: string;
  unavailable?: string;
}

export const UNAVAILABLE_MESSAGE =
  'Dịch vụ liên quan đang tạm thời gián đoạn. Dữ liệu chưa bị thay đổi — vui lòng thử lại sau ít phút.';

export function isDependencyUnavailable(error: AppError): boolean {
  return error.status === 503;
}

export function communityErrorMessage(error: unknown, copy: CommunityErrorCopy = {}): string {
  const appError = normalizeError(error);
  const paymentMessage = paymentLifecycleError(appError);
  if (paymentMessage) return paymentMessage;
  if (appError.code === 'EVENT_PAYMENT_ALREADY_COLLECTED')
    return 'Sự kiện đã có khoản phí được thanh toán nên không thể hủy. Hiệp hội có thể đóng đăng ký để ngừng nhận người tham dự mới.';
  if (appError.code === 'EVENT_PAYMENT_CANCELLATION_PENDING')
    return 'Cổng thanh toán chưa xác nhận đóng giao dịch. Chỗ vẫn được giữ; vui lòng kiểm tra lại sau.';
  if (appError.code === 'EVENT_PAYMENT_HOLD_EXPIRED')
    return 'Đã hết thời gian giữ chỗ. Tải lại trạng thái đăng ký trước khi thanh toán.';
  if (appError.code === 'EVENT_QUOTA_EXCEEDED')
    return 'Đã đạt hạn mức sự kiện trong tháng UTC của gói. Sự kiện nháp hoặc đã hủy vẫn được tính.';
  if (isDependencyUnavailable(appError)) return copy.unavailable ?? UNAVAILABLE_MESSAGE;
  switch (appError.category) {
    case 'validation':
      return (
        copy.validation ??
        'Thông tin chưa đáp ứng quy tắc của hệ thống. Vui lòng kiểm tra lại các trường đã nhập.'
      );
    case 'forbidden':
      return copy.forbidden ?? 'Bạn không có quyền thực hiện thao tác này.';
    case 'not_found':
      return (
        copy.notFound ?? 'Không tìm thấy mục này hoặc mục không hiển thị với tài khoản của bạn.'
      );
    case 'conflict':
      return (
        copy.conflict ??
        'Trạng thái vừa thay đổi hoặc thao tác không còn hợp lệ. Vui lòng tải lại và thử lại.'
      );
    default:
      return getErrorMessage(appError);
  }
}
