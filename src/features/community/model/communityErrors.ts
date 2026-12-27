import { getErrorMessage, normalizeError, type AppError } from '@/core/errors';
import { paymentLifecycleError } from '@/features/platform';

/**
 * Community & Event errors are ProblemDetails with only `status`/`title`, so the HTTP status is the
 * contract: 400 invalid input, 403 not allowed (or VOTING disabled by Platform), 404 not found or
 * hidden by scope, 409 lifecycle/version/duplicate conflict, 503 a dependency (IAM, Company &
 * Membership, Platform) is temporarily unavailable. 401 is resolved by the HTTP client
 * (one refresh, then sign-out).
 */
export interface CommunityErrorCopy {
  validation?: string;
  forbidden?: string;
  notFound?: string;
  conflict?: string;
  unavailable?: string;
}

const UNAVAILABLE_MESSAGE =
  'Dịch vụ liên quan đang tạm thời gián đoạn. Dữ liệu chưa bị thay đổi — vui lòng thử lại sau ít phút.';

function isDependencyUnavailable(error: AppError): boolean {
  return error.status === 503;
}

export function communityErrorMessage(error: unknown, copy: CommunityErrorCopy = {}): string {
  const appError = normalizeError(error);
  if (appError.code === 'TENANT_NOT_ACTIVE')
    return 'Hiệp hội đang tạm ngưng. Nội dung cộng đồng sẽ mở lại khi hiệp hội hoạt động trở lại.';
  const validationMessages: Record<string, string> = {
    PLATFORM_OPERATIONAL_ACCESS_DENIED:
      'Gói nền tảng của hiệp hội đã hết hạn nên chưa làm được việc này. Vào Hiệp hội → Gói nền tảng để gia hạn rồi thử lại.',
    PAYOUT_ACCOUNT_REQUIRED:
      'Chưa có tài khoản nhận tiền đang dùng nên chưa công bố được sự kiện có phí. Vào Hóa đơn & Thanh toán → Tài khoản nhận tiền để thiết lập; bản nháp vẫn được giữ.',
    INVALID_EVENT_FEE: 'Phí tham dự phải là số nguyên từ 1.000 đến 50.000.000 đồng.',
    EVENT_ROLE_NOT_ALLOWED: 'Chỉ chủ doanh nghiệp mới có thể tham gia sự kiện.',
    EVENT_COMPANY_UNAVAILABLE: 'Doanh nghiệp chưa đủ điều kiện hoạt động để tham gia sự kiện.',
    EVENT_MEMBERS_ONLY: 'Sự kiện này chỉ dành cho hội viên đang hoạt động.',
    EVENT_REGISTRATION_OWNER_REQUIRED: 'Chỉ tài khoản đã đăng ký mới có thể điểm danh.',
    EVENT_INVALID_VENUE_CODE:
      'Mã điểm danh không hợp lệ hoặc đã hết hạn. Hãy quét mã mới của sự kiện.',
    EVENT_REVOKE_ADMIN_ONLY: 'Chỉ quản trị viên hiệp hội mới có thể hủy điểm danh thủ công.',
    SURVEY_ROLE_NOT_ALLOWED: 'Chỉ chủ doanh nghiệp mới có thể tham gia khảo sát.',
    SURVEY_COMPANY_UNAVAILABLE: 'Doanh nghiệp chưa đủ điều kiện hoạt động để tham gia khảo sát.',
    SURVEY_MEMBERSHIP_REQUIRED: 'Bạn cần tư cách hội viên đang hoạt động để tham gia khảo sát.',
    SURVEY_NOT_IN_AUDIENCE: 'Doanh nghiệp của bạn không thuộc đối tượng của khảo sát này.',
    SURVEY_ANONYMOUS_RESPONSES: 'Khảo sát ẩn danh chỉ cho phép xem kết quả tổng hợp.',
    EVENT_REGISTRATION_EXPIRED: 'Đã qua hạn đăng ký. Hãy sửa giờ đóng đăng ký trước khi công bố.',
    EVENT_TIME_INVALID:
      'Thời gian sự kiện không hợp lệ. Khi công bố, thời điểm bắt đầu phải ở tương lai.',
    EVENT_LOCATION_REQUIRED: 'Nhập đủ tên địa điểm và địa chỉ cho sự kiện trực tiếp.',
    EVENT_LINK_REQUIRED: 'Nhập liên kết HTTPS trước khi công bố sự kiện trực tuyến.',
    EVENT_FORMAT_INVALID: 'Chọn hình thức trực tiếp hoặc trực tuyến.',
    EVENT_FORMAT_MISMATCH: 'Thông tin địa điểm hoặc liên kết không phù hợp với hình thức đã chọn.',
    EVENT_FORMAT_LOCKED: 'Không thể đổi hình thức sau khi công bố.',
    EVENT_ENDED: 'Sự kiện đã kết thúc nên không thể chỉnh sửa.',
    EVENT_LOCATION_LOCKED: 'Sự kiện đã bắt đầu nên không thể đổi địa điểm.',
    EVENT_CAPACITY_INVALID: 'Sức chứa phải là số nguyên dương.',
    EVENT_PUBLISHED_TERMS_LOCKED:
      'Sự kiện đã công bố nên không đổi được phí hoặc đối tượng tham gia.',
    EVENT_STARTED_TIMES_LOCKED: 'Sự kiện đã bắt đầu nên không đổi được thời gian.',
    EVENT_REGISTRATION_TIMES_LOCKED:
      'Đăng ký đã đóng nên không đổi được giờ mở/đóng đăng ký. Các thông tin khác vẫn sửa được.',
    SURVEY_NOT_STARTED:
      'Khảo sát chưa đến giờ mở nên không thể đóng — hãy hủy khảo sát nếu không dùng nữa.',
    EVENT_CAPACITY_BELOW_TAKEN: 'Sức chứa không được thấp hơn số chỗ đã có người giữ.',
    EVENT_ALREADY_HELD:
      'Sự kiện đã có người điểm danh nên không thể hủy. Hãy kết thúc sự kiện khi đến giờ kết thúc.',
    EVENT_URL_INVALID: 'Nhập liên kết HTTPS hợp lệ, không chứa tài khoản hay mật khẩu.',
    EVENT_SCHEDULE_INVALID: 'Kiểm tra thời gian, nội dung và thứ tự lịch trình.',
    COMMUNITY_TEXT_INVALID: 'Nội dung trống, quá dài hoặc chứa ký tự không hợp lệ.',
    NOTICE_AUDIENCE_INVALID:
      'Chọn đúng người nhận: tất cả hội viên, 1–50 gói hội viên, hoặc hội viên hết hạn trong 1–90 ngày.',
    NOTICE_PRIORITY_INVALID: 'Chọn mức độ thông báo hợp lệ.',
    NOTICE_NOT_SENT: 'Thông báo đang được gửi; chờ gửi xong rồi mới nhắc lại.',
    NOTICE_NOTHING_TO_REMIND: 'Mọi người nhận đã đọc thông báo, không cần nhắc lại.',
    NOTICE_REMINDER_LIMIT: 'Đã nhắc lại tối đa 3 lần cho thông báo này.',
    NOTICE_REMINDER_TOO_SOON: 'Mỗi lần nhắc lại cách nhau ít nhất 24 giờ.',
    SURVEY_CLOSES_AT_REQUIRED: 'Nhập thời điểm đóng khảo sát.',
    COMMUNITY_TIME_EXPIRED: 'Đã quá thời gian – cần sửa lại thời gian trước khi mở.',
    SURVEY_OPTIONS_DUPLICATE: 'Các phương án trong một câu hỏi phải khác nhau.',
    VOTING_OPTIONS_DUPLICATE: 'Các phương án biểu quyết phải khác nhau.',
    VOTING_VISIBILITY_INVALID: 'Chọn cách hiển thị kết quả hợp lệ.',
    VOTING_DECISION_INVALID: 'Chọn quy tắc xác định kết quả hợp lệ.',
    VOTING_OPTION_INVALID: 'Phương án biểu quyết không hợp lệ.',
    VOTING_ELIGIBILITY_NOT_READY: 'Chưa chốt danh sách cử tri. Bạn chỉ có thể hủy phiên lúc này.',
    VOTING_VOTER_LIST_NOT_DUE:
      'Chỉ chốt được danh sách cử tri khi phiên đang mở, đã đến giờ bắt đầu và chưa đến giờ đóng.',
    VOTING_INTERRUPTED:
      'Hiệp hội bị tạm đình chỉ trong thời gian biểu quyết nên phiên này sẽ tự động bị hủy trong ít giây, không có kết quả.',
    VOTING_DISABLED:
      'Gói nền tảng của hiệp hội hiện không bao gồm biểu quyết. Bạn vẫn có thể hủy hoặc đóng sớm phiên đang mở.',
    VOTING_ROLE_NOT_ALLOWED: 'Chỉ chủ doanh nghiệp hội viên mới được bỏ phiếu.',
    VOTING_MEMBERSHIP_REQUIRED: 'Doanh nghiệp chưa có hội viên còn hiệu lực trong hiệp hội này.',
    VOTING_NOT_ELIGIBLE:
      'Doanh nghiệp không có trong danh sách cử tri của phiên này (danh sách được chốt lúc phiên bắt đầu).',
    VOTING_TIME_INVALID: 'Thời điểm đóng phải sau thời điểm mở.',
    VOTING_TURNOUT_INVALID:
      'Tỷ lệ tham gia phải lớn hơn 0, không quá 100 và tối đa 2 chữ số thập phân.',
    INVALID_EVENT_FEE_REFUND_DATE: 'Ngày hoàn phải từ ngày doanh nghiệp thanh toán đến hôm nay.',
    INVALID_EVENT_FEE_REFUND_NOTE: 'Ghi chú tối đa 500 ký tự.',
    EVENT_FEE_REFUND_REASON_REQUIRED: 'Nhập lý do bỏ ghi nhận (tối đa 500 ký tự).',
    EVENT_FEE_REFUND_ALREADY_RECORDED: 'Khoản phí này đã được ghi nhận hoàn tiền.',
    EVENT_FEE_REFUND_REFERENCE_REQUIRED: 'Nhập mã giao dịch ngân hàng của lần chuyển trả.',
    INVALID_EVENT_FEE_REFUND_ID: 'Chưa xác định được ghi nhận hoàn phí. Vui lòng tải lại trang.',
    EVENT_FEE_REFUND_CHANGED:
      'Ghi nhận hoàn phí đã thay đổi ở nơi khác. Vui lòng đóng cửa sổ và kiểm tra lại.',
    EVENT_FEE_NOT_COLLECTED: 'Khoản phí này chưa được thu nên không cần hoàn.',
    EVENT_NOT_CANCELLED_PAID_EVENT: 'Chỉ ghi nhận hoàn phí cho sự kiện có phí đã bị hủy.',
    EVENT_NOT_AWAITING_OUTCOME:
      'Sự kiện này không còn chờ xác nhận. Tải lại để xem trạng thái mới nhất.',
    EVENT_OUTCOME_ADMIN_ONLY: 'Chỉ quản trị hiệp hội được xác nhận sự kiện đã tổ chức.',
    TENANT_NOT_SUSPENDED:
      'Hiệp hội không còn tạm đình chỉ nên hiệp hội tự xử lý sự kiện của mình. Tải lại để xem trạng thái mới.',
    PLATFORM_REASON_INVALID: 'Nhập lý do từ 5 đến 300 ký tự.',
    EVENT_WITHOUT_OBLIGATION: 'Sự kiện này không còn khoản phí nào cần xử lý. Tải lại danh sách.',
    EVENT_FEE_REFUND_ADMIN_ONLY: 'Chỉ quản trị hiệp hội được ghi nhận hoàn phí.',
    VOTING_THRESHOLD_INVALID:
      'Ngưỡng biểu quyết phải lớn hơn 0, không quá 100 và tối đa 2 chữ số thập phân.',
  };
  const validationMessage = appError.code ? validationMessages[appError.code] : undefined;
  if (validationMessage) return validationMessage;
  const paymentMessage = paymentLifecycleError(appError);
  if (paymentMessage) return paymentMessage;
  if (appError.code === 'EVENT_PAYMENT_ALREADY_COLLECTED')
    return 'Khoản phí vừa được thanh toán trong lúc xử lý. Vui lòng tải lại và thử lại.';
  if (appError.code === 'EVENT_PAYMENT_CANCELLATION_PENDING')
    return 'Cổng thanh toán chưa xác nhận đóng giao dịch. Chỗ vẫn được giữ; vui lòng kiểm tra lại sau.';
  if (appError.code === 'EVENT_PAYMENT_HOLD_EXPIRED')
    return 'Đã hết thời gian giữ chỗ. Tải lại trạng thái đăng ký trước khi thanh toán.';
  if (appError.code === 'EVENT_QUOTA_EXCEEDED')
    return 'Đã đạt hạn mức sự kiện trong tháng theo giờ Việt Nam của gói. Sự kiện nháp hoặc đã hủy vẫn được tính.';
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
