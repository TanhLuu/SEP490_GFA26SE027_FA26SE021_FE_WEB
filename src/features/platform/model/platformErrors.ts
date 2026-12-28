import {
  type AppError,
  changedMessage,
  getErrorMessage,
  normalizeError,
  NOT_FOUND_MESSAGE,
} from '@/core/errors';
import { fileSizeMessage, fileTypeMessage } from '@/shared/utils/fileMessages';
import { paymentLifecycleError } from './paymentErrors';
import { LEGAL_ERRORS } from './legalVerification';
import { TENANT_CHANGE_ERRORS } from './tenantChangeRequests';

/**
 * Platform & Tenant answers ProblemDetails without a stable `code` (only status + English detail),
 * so messages are chosen by HTTP category and the operation's context, never by parsing text
 * (change requests do send stable codes; those are mapped first).
 */
export interface PlatformErrorContext {
  /** Message for 409 (state changed / not allowed in the current state). */
  conflict?: string;
  /** Message for 403 (missing permission, wrong scope or operational gate). */
  forbidden?: string;
  /** Message for 404. */
  notFound?: string;
  /** Message for 503 (IAM/Billing dependency unavailable). */
  unavailable?: string;
}

/** Suspending, closing, reopening and settling money of an association. */
const LIFECYCLE_ERRORS: Record<string, string> = {
  CONCURRENCY_CONFLICT: changedMessage(),
  TENANT_CLOSING_BLOCKED:
    'Chưa thể đóng hiệp hội vì còn việc chưa xử lý xong. Danh sách cần xử lý đã được cập nhật.',
  TENANT_CLOSED:
    'Hiệp hội đang đóng. Mở lại hiệp hội trước khi ghi khoản tiền vào gói, hoặc đánh dấu đã xử lý bên ngoài.',
  TENANT_SETUP_NOT_PENDING: 'Chỉ hủy khởi tạo khi hiệp hội còn chờ kích hoạt.',
  SUSPENSION_ALREADY_MANUAL: 'Hiệp hội đã được đình chỉ thủ công.',
  ADMIN_ACCESS_NOT_GRANTED:
    'Quản trị viên hiệp hội chưa có quyền quản trị. Chọn “Gửi lại quyền quản trị”, chờ quyền có hiệu lực rồi khôi phục.',
  ADMIN_ACCESS_ALREADY_GRANTED: 'Quản trị viên hiệp hội đã có quyền quản trị.',
  ADMIN_ACCOUNT_MISSING: 'Hiệp hội không có tài khoản quản trị viên để gửi quyền.',
  ADMIN_ACCOUNT_NOT_ELIGIBLE:
    'Tài khoản quản trị viên hiệp hội đang bị khóa hoặc chưa xác minh email. Mở khóa hoặc bàn giao tài khoản trước.',
  SUBSCRIPTION_INVOICE_NOT_CANCELLABLE:
    'Chưa thể hủy: hóa đơn đã thu tiền hoặc cổng thanh toán chưa xác nhận đóng giao dịch. Kiểm tra hóa đơn trước khi thử lại.',
  SUBSCRIPTION_PAYMENT_NOT_APPLICABLE:
    'Không ghi được khoản tiền vào gói vì kỳ gói đã hủy hoặc không còn khớp. Xử lý bên ngoài rồi đánh dấu đã xử lý.',
  SETTLEMENT_NOTE_INVALID: 'Vui lòng nhập ghi chú xử lý từ 5 đến 500 ký tự.',
};

export function platformErrorMessage(error: unknown, context: PlatformErrorContext = {}): string {
  const appError: AppError = normalizeError(error);
  if (appError.code === 'BRANDING_IMAGE_SIZE_INVALID')
    return fileSizeMessage('2 MB với logo, 512 KB với biểu tượng trang');
  if (appError.code === 'BRANDING_IMAGE_TYPE_INVALID')
    return fileTypeMessage('PNG, JPEG hoặc WebP với logo, PNG hoặc ICO với biểu tượng trang');
  if (appError.code === 'BRANDING_VERSION_CONFLICT') return context.conflict ?? changedMessage();
  if (appError.code === 'BRANDING_VERSION_REQUIRED')
    return 'Vui lòng tải lại nhận diện hiệp hội trước khi lưu ảnh.';
  if (appError.code === 'BRANDING_TENANT_NOT_ACTIVE')
    return 'Hiệp hội đang bị đình chỉ hoặc không còn hoạt động.';
  if (appError.code === 'SUBSCRIPTION_RENEWAL_UNAVAILABLE') {
    return 'Gói hiện tại đã ngừng bán hoặc chưa có cấu hình được phép gia hạn. Vui lòng chọn Đổi gói.';
  }
  if (appError.code === 'PROFILE_FIELD_INVALID') {
    const fields: Record<string, string> = {
      contactEmail: 'Email liên hệ',
      contactPhone: 'Số điện thoại',
      displayName: 'Tên hiển thị',
      description: 'Giới thiệu',
      addressText: 'Địa chỉ',
    };
    return `${fields[appError.field ?? ''] ?? 'Thông tin hồ sơ'} chưa hợp lệ. Vui lòng kiểm tra lại.`;
  }
  const changeMessage = appError.code
    ? (TENANT_CHANGE_ERRORS[appError.code] ??
      LEGAL_ERRORS[appError.code] ??
      LIFECYCLE_ERRORS[appError.code])
    : undefined;
  if (changeMessage) return changeMessage;
  const paymentMessage = paymentLifecycleError(appError);
  if (paymentMessage) return paymentMessage;
  if (appError.code === 'PLAN_PRICE_OUT_OF_RANGE') return getErrorMessage(appError);
  if (appError.status === 409) return context.conflict ?? changedMessage();
  if (appError.status === 403) {
    return context.forbidden ?? 'Bạn không có quyền thực hiện thao tác này trong phạm vi hiện tại.';
  }
  if (appError.status === 404) return context.notFound ?? NOT_FOUND_MESSAGE;
  if (appError.status === 503) {
    return (
      context.unavailable ??
      'Dịch vụ liên quan tạm thời không khả dụng. Vui lòng thử lại sau ít phút.'
    );
  }
  if (appError.status === 400) {
    return 'Thông tin chưa hợp lệ theo quy định của hệ thống. Vui lòng kiểm tra lại các trường đã nhập.';
  }
  return getErrorMessage(appError);
}

/**
 * A mutation whose response never arrived (network failure) may still have been applied.
 * The caller must reload authoritative state instead of repeating the request.
 */
export function isUnknownOutcome(error: unknown): boolean {
  const appError = normalizeError(error);
  return (
    appError.category === 'network' || (appError.status !== undefined && appError.status >= 500)
  );
}

export const UNKNOWN_OUTCOME_MESSAGE =
  'Không nhận được phản hồi chắc chắn từ hệ thống. Dữ liệu đã được tải lại để kiểm tra kết quả; thao tác không được gửi lại tự động.';
