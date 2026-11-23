import { getErrorMessage, normalizeError } from '@/core/errors';
import type { StatusTone } from '@/shared/ui';
import type {
  ConnectionStatus,
  ConnectionView,
  MeetingStatus,
  NeedStatus,
  NeedType,
  ConnectionSourceType,
  IntroductionStatus,
} from './contracts';

export interface Label {
  label: string;
  tone: StatusTone;
}

const unknown = (value: string): Label => ({ label: value, tone: 'neutral' });

export const NEED_TYPE_LABELS: Record<NeedType, string> = { BUY: 'Muốn mua', SELL: 'Muốn bán' };

const NEED_STATUS: Record<NeedStatus, Label> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  ACTIVE: { label: 'Đang hiển thị', tone: 'success' },
  PAUSED: { label: 'Tạm dừng', tone: 'warning' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
};
export const needStatus = (value: string) => NEED_STATUS[value as NeedStatus] ?? unknown(value);

const INTRODUCTION_STATUS: Record<IntroductionStatus, Label> = {
  PROPOSED: { label: 'Đề xuất', tone: 'neutral' },
  SENT: { label: 'Đã gửi', tone: 'info' },
  ACCEPTED: { label: 'Đã nhận lời', tone: 'success' },
  DECLINED: { label: 'Đã từ chối', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'warning' },
};
export const introductionStatus = (value: string) =>
  INTRODUCTION_STATUS[value as IntroductionStatus] ?? unknown(value);

const CONNECTION_STATUS: Record<ConnectionStatus, Label> = {
  CANCELLED: { label: 'Đã rút lời mời', tone: 'neutral' },
  PENDING: { label: 'Chờ chấp nhận', tone: 'info' },
  CONNECTED: { label: 'Đã kết nối', tone: 'success' },
  DECLINED: { label: 'Đã từ chối', tone: 'neutral' },
  BLOCKED: { label: 'Bạn đã chặn', tone: 'danger' },
  UNAVAILABLE: { label: 'Không thể trao đổi', tone: 'warning' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
};
export const connectionStatus = (value: string) =>
  CONNECTION_STATUS[value as ConnectionStatus] ?? unknown(value);

export const CONNECTION_SOURCE_LABELS: Record<ConnectionSourceType, string> = {
  BUSINESS_NEED: 'Từ bài đăng B2B',
  INTRODUCTION: 'Từ lời giới thiệu',
  EVENT: 'Từ sự kiện',
  DIRECT: 'Kết nối trực tiếp',
};

const MEETING_STATUS: Record<MeetingStatus, Label> = {
  PROPOSED: { label: 'Đề xuất', tone: 'info' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'success' },
  COMPLETED: { label: 'Đã diễn ra', tone: 'neutral' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
  NO_SHOW: { label: 'Vắng mặt', tone: 'warning' },
};
export const meetingStatus = (value: string) =>
  MEETING_STATUS[value as MeetingStatus] ?? unknown(value);

/** The other company of a connection, seen from the signed-in Company. */
export function counterpartOf(
  connection: Pick<ConnectionView, 'companyAId' | 'companyBId'>,
  own: string,
) {
  return connection.companyAId.toLowerCase() === own.toLowerCase()
    ? connection.companyBId
    : connection.companyAId;
}

const CODE_MESSAGES: Record<string, string> = {
  MESSAGE_ATTACHMENT_TYPE_NOT_ALLOWED: 'Chỉ gửi ảnh PNG/JPEG/WebP, Word (.doc/.docx) hoặc PDF.',
  MESSAGE_ATTACHMENT_CONTENT_INVALID:
    'Nội dung tệp không khớp định dạng hoặc tệp bị hỏng. Vui lòng chọn lại.',
  MESSAGE_ATTACHMENT_TOO_LARGE: 'Mỗi tệp tối đa 10 MB.',
  INVALID_MESSAGE_ATTACHMENTS: 'Mỗi tin nhắn đính kèm từ 1 đến 5 tệp.',
  MESSAGE_ATTACHMENT_STORAGE_UNAVAILABLE: 'Chưa thể truy cập tệp. Vui lòng thử lại sau.',
  ATTACHMENT_NOT_FOUND: 'Tệp không còn tồn tại hoặc bạn không có quyền xem.',

  CONNECTION_RETRY_COOLDOWN:
    'Chưa thể gửi lại lời mời trong thời gian chờ chống làm phiền. Vui lòng thử lại sau.',
  CONNECTION_BLOCKER_REQUIRED: 'Chỉ doanh nghiệp đã chặn mới được bỏ chặn.',
  CONNECTION_REQUESTER_REQUIRED: 'Chỉ bên gửi mới được rút lời mời đang chờ.',
  MEETING_RESPONSE_WINDOW_ENDED: 'Lịch hẹn đã tới giờ bắt đầu và không còn nhận phản hồi.',
  ELIGIBLE_TENANT_MEMBERSHIP_REQUIRED:
    'Doanh nghiệp cần là hội viên đang hoạt động của hiệp hội này để dùng mạng lưới giao thương.',
  ACTIVE_COMPANY_PROJECTION_REQUIRED:
    'Doanh nghiệp chưa ở trạng thái hoạt động trên mạng lưới giao thương.',
  NEED_VERSION_CONFLICT: 'Bài đăng vừa được cập nhật ở nơi khác. Dữ liệu mới nhất đã được tải lại.',
  CONNECTION_VERSION_CONFLICT: 'Kết nối vừa thay đổi. Dữ liệu mới nhất đã được tải lại.',
  MEETING_VERSION_CONFLICT: 'Lịch hẹn vừa thay đổi. Dữ liệu mới nhất đã được tải lại.',
  CONNECTION_STATE_CONFLICT: 'Trạng thái kết nối không cho phép thao tác này.',
  CONNECTION_RECIPIENT_REQUIRED: 'Chỉ doanh nghiệp nhận lời mời mới có thể chấp nhận hoặc từ chối.',
  CONNECTION_NOT_CONNECTED: 'Hai doanh nghiệp cần ở trạng thái đã kết nối.',
  CONNECTION_UNAVAILABLE: 'Hiện không thể tiếp tục trao đổi với doanh nghiệp này.',
  CONNECTION_REOPEN_POLICY_REQUIRED: 'Chưa thể gửi lại lời mời lúc này.',
  MESSAGING_RELATIONSHIP_NOT_ACTIVE: 'Hiện không thể gửi tin nhắn cho doanh nghiệp này.',
  MEETING_COUNTERPART_REPRESENTATIVE_REQUIRED:
    'Đối tác chưa có người đại diện để nhận lịch hẹn. Hãy thử lại sau.',
  SELF_INTRODUCTION_NOT_ALLOWED:
    'Không thể tự giới thiệu doanh nghiệp của bạn. Hãy gửi lời mời kết nối trực tiếp.',
  MEETING_COMPLETION_NOT_ALLOWED: 'Chỉ đánh dấu hoàn thành lịch hẹn đã xác nhận và đã đến giờ.',
  MEETING_RESPONSE_CONFLICT: 'Bạn đã phản hồi lịch hẹn này.',
  MEETING_TERMINAL: 'Lịch hẹn đã kết thúc hoặc bị hủy.',
  INVITATION_STATE_CONFLICT: 'Lời mời đã được phản hồi hoặc đã bị hủy.',
  INTRODUCTION_STATE_CONFLICT: 'Lời giới thiệu đã được phản hồi.',
  INTRODUCTION_RECIPIENT_REQUIRED: 'Chỉ doanh nghiệp được giới thiệu mới có thể phản hồi.',
  INVALID_NEED_SCOPES:
    'Chọn ít nhất một hiệp hội mà doanh nghiệp đang là hội viên cho phạm vi hiển thị này.',
  INVALID_NEED_TRADE_DETAILS:
    'Kiểm tra thông tin sản phẩm, ngành nghề, địa điểm và yêu cầu bổ sung.',
  INVALID_NEED_PRICE: 'Kiểm tra giá/ngân sách, khoảng giá và cách tính giá.',
  INVALID_NEED_QUANTITY: 'Số lượng phải lớn hơn 0, tối đa 3 số thập phân và phải có đơn vị tính.',
  NEED_DELIVERY_WINDOW_ELAPSED:
    'Thời hạn giao hàng đã qua. Cập nhật thời gian trước khi công bố hoặc tiếp tục hiển thị bài.',
  INVALID_NEED_DELIVERY_WINDOW: 'Thời gian kết thúc giao/triển khai phải từ ngày bắt đầu trở đi.',
  INVALID_NEED_SPECIFICATION: 'Quy cách sản phẩm tối đa 300 ký tự.',
  INVALID_NEED_MIN_ORDER:
    'Đơn tối thiểu chỉ dùng cho bài muốn bán, phải lớn hơn 0 và không vượt số lượng có thể cung cấp.',
  INVALID_NEED_PACKAGING:
    'Quy cách đóng gói cần cả số lượng và đơn vị bên trong, khác đơn vị của bài.',
  NEED_PACKAGING_NOT_ALLOWED_FOR_STANDARD_UNIT:
    'Đơn vị này đã có quy đổi chuẩn (ví dụ tấn, kg) nên không cần khai quy cách đóng gói.',
  INVALID_MEASUREMENT_UNIT_CONVERSION:
    'Quy đổi không hợp lệ: cần cả đơn vị gốc và hệ số dương; đơn vị gốc không được có gốc khác, và đơn vị đang làm gốc không được gán gốc.',
  MEASUREMENT_UNIT_ADMIN_REQUIRED:
    'Chỉ quản trị nền tảng đã xác thực MFA được quản lý đơn vị tính.',
  INVALID_MEASUREMENT_UNIT: 'Kiểm tra tên và phiên bản đơn vị tính.',
  PRODUCT_CATEGORY_ADMIN_REQUIRED: 'Chỉ quản trị nền tảng được quản lý danh mục sản phẩm.',
  PRODUCT_CATEGORY_REQUIRED: 'Vui lòng chọn danh mục sản phẩm để lưu hoặc kích hoạt tin.',
  PRODUCT_CATEGORY_INVALID: 'Kiểm tra mã, tên, nhóm cha và thứ tự danh mục.',
  PRODUCT_CATEGORY_NOT_FOUND: 'Danh mục không còn tồn tại. Vui lòng chọn lại.',
  PRODUCT_CATEGORY_NOT_LEAF: 'Hãy chọn danh mục con trong một nhóm.',
  PRODUCT_CATEGORY_INACTIVE: 'Danh mục hoặc nhóm đã tắt. Vui lòng chọn danh mục khác.',
  PRODUCT_CATEGORY_IN_USE:
    'Danh mục đang có tin sử dụng hoặc còn danh mục con. Bạn có thể tắt thay vì xóa.',
  PRODUCT_CATEGORY_VERSION_CONFLICT: 'Danh mục vừa được thay đổi. Tải lại để tiếp tục.',
  PRODUCT_CATEGORY_SAVE_CONFLICT: 'Mã hoặc tên danh mục trong cùng nhóm đã tồn tại.',
  MEASUREMENT_UNIT_NOT_FOUND: 'Đơn vị tính không còn tồn tại. Vui lòng chọn lại.',
  MEASUREMENT_UNIT_INACTIVE: 'Đơn vị tính đã ngừng sử dụng. Vui lòng chọn đơn vị khác.',
  MEASUREMENT_UNIT_VERSION_CONFLICT: 'Đơn vị vừa được thay đổi. Tải lại để tiếp tục.',
  MEASUREMENT_UNIT_SAVE_CONFLICT: 'Chưa lưu được đơn vị. Vui lòng thử lại.',
  MEASUREMENT_UNIT_IN_USE:
    'Đơn vị đang được bài đăng hoặc quy đổi khác sử dụng nên không thể xóa. Hãy ngừng sử dụng thay thế.',
  MEASUREMENT_UNIT_CATALOG_UNAVAILABLE: 'Chưa tải được danh mục đơn vị tính. Vui lòng thử lại.',
  AI_MATCHING_NOT_CONFIGURED: 'Gợi ý đối tác bằng AI chưa được cấu hình trên hệ thống.',
  AI_MATCHING_UNAVAILABLE: 'Không kết nối được dịch vụ AI. Vui lòng thử lại sau.',
  AI_MATCHING_INDEXING_IN_PROGRESS:
    'Đang chuẩn bị dữ liệu bài đăng để ghép đối tác. Kết quả sẽ tự cập nhật khi hoàn tất.',
  AI_BUSY: 'Hệ thống AI đang bận, vui lòng thử lại sau.',
  AI_RATE_LIMITED: 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.',
  AI_ANALYSIS_LIMIT_REACHED: 'Hiệp hội đã dùng hết lượt AI phân tích của tháng này.',
  AI_MATCHING_TIMEOUT: 'Dịch vụ AI phản hồi quá lâu. Vui lòng thử lại.',
  AI_MATCHING_INVALID_RESPONSE: 'Dịch vụ AI trả về kết quả không hợp lệ. Vui lòng thử lại.',
  MATCHING_NEED_NOT_EFFECTIVE: 'Chỉ gợi ý cho bài đăng đang hiển thị và còn hiệu lực.',
  MATCHING_NEED_TENANT_SCOPE_REQUIRED:
    'Bài đăng chưa được hiển thị trong hiệp hội này hoặc doanh nghiệp không còn là hội viên.',
  MEMBERSHIP_BENEFIT_LIMIT_REACHED:
    'Đã hết hạn mức của gói hội viên. Liên hệ hiệp hội để nâng cấp hoặc gia hạn.',
  MEMBERSHIP_BENEFIT_NOT_INCLUDED: 'Gói hội viên chưa bao gồm quyền lợi này.',
  MEMBERSHIP_NOT_ACTIVE: 'Kỳ hội viên chưa có hiệu lực. Vui lòng mua hoặc gia hạn gói.',
  MEMBERSHIP_BENEFIT_UNAVAILABLE: 'Chưa kiểm tra được hạn mức. Vui lòng thử lại sau.',
  MEMBERSHIP_BENEFIT_TENANT_REQUIRED: 'Chọn hiệp hội để áp dụng hạn mức.',
  B2B_PACKAGE_DISABLED: 'Gói dịch vụ của hiệp hội chưa bật giao thương B2B.',
  RECOMMENDATION_REFRESH_FAILED: 'Chưa cập nhật được gợi ý. Hệ thống sẽ tự thử lại.',
  RECOMMENDED_COMPANY_NOT_FOUND: 'Không tìm thấy doanh nghiệp được gợi ý.',
  INVALID_RECOMMENDED_COMPANY: 'Doanh nghiệp được chọn không hợp lệ.',
  CONNECTION_PAIR_ALREADY_PENDING: 'Đã có một yêu cầu kết nối đang chờ giữa hai doanh nghiệp.',
  INVALID_CONNECTION_TRANSITION: 'Trạng thái kết nối không cho phép thao tác này.',
  SAME_TENANT_MEMBERSHIP_REQUIRED:
    'Hai doanh nghiệp cần cùng là hội viên đang hoạt động của hiệp hội này.',
  ELIGIBLE_TARGET_COMPANY_REQUIRED:
    'Doanh nghiệp được chọn chưa đủ điều kiện kết nối trong hiệp hội này.',
  ELIGIBLE_COMPANY_MEMBERSHIP_REQUIRED: 'Doanh nghiệp cần là hội viên đang hoạt động của hiệp hội.',
  ELIGIBLE_SCOPE_MEMBERSHIP_REQUIRED:
    'Chỉ chọn được hiệp hội mà doanh nghiệp đang là hội viên hoạt động.',
  EVENT_CONTEXT_PROOF_REQUIRED: 'Không xác minh được bối cảnh sự kiện chung của hai doanh nghiệp.',
  ELIGIBLE_INTRODUCER_REQUIRED: 'Doanh nghiệp cần là hội viên đang hoạt động để giới thiệu.',
  MEMBER_REFERRAL_DISABLED: 'Hiệp hội chưa bật tính năng giới thiệu giữa hội viên.',
  DUPLICATE_SAVED_POST: 'Mục này đã có trong danh sách đã lưu.',
  NEED_TERMINAL_STATE: 'Bài đăng đã đóng hoặc hết hạn, không thể thay đổi.',
  INVALID_NEED_TRANSITION: 'Trạng thái bài đăng không cho phép thao tác này.',
  MEETING_CONNECTED_CONNECTION_REQUIRED: 'Chỉ đặt lịch hẹn khi hai doanh nghiệp đang kết nối.',
  MEETING_CREATOR_REQUIRED: 'Chỉ người tạo lịch hẹn mới thực hiện được thao tác này.',
  MEETING_OWN_RESPONSE_REQUIRED: 'Bạn không nằm trong danh sách được mời của lịch hẹn này.',
  MEETING_PARTICIPANT_ACCOUNT_NOT_VERIFIED: 'Không xác minh được người đại diện được mời.',
  INVALID_MEETING_SCHEDULE:
    'Thời gian lịch hẹn không hợp lệ (kết thúc phải sau bắt đầu và ở tương lai).',
  INVALID_OFFLINE_MEETING_LOCATION: 'Lịch hẹn trực tiếp cần có địa điểm.',
  INVALID_MEETING_URL: 'Đường dẫn họp trực tuyến không hợp lệ.',
  BUSINESS_CARD_PROFILE_UNAVAILABLE:
    'Chưa tải được thông tin danh thiếp từ tài khoản. Vui lòng thử lại.',
  BUSINESS_CARD_QR_NOT_FOUND: 'QR không hợp lệ hoặc doanh nghiệp hiện không khả dụng.',
};

/** B2B ProblemDetails carry a stable `code`; fall back to status-based copy. */
/** Message for a code stored by the Backend (e.g. the last failed recommendation refresh). */
export function b2bCodeMessage(code: string): string {
  return CODE_MESSAGES[code] ?? 'Chưa cập nhật được gợi ý. Hệ thống sẽ tự thử lại.';
}

export function b2bErrorMessage(
  error: unknown,
  copy: Partial<
    Record<'forbidden' | 'notFound' | 'conflict' | 'unavailable' | 'validation', string>
  > = {},
): string {
  const appError = normalizeError(error);
  const known = appError.code ? CODE_MESSAGES[appError.code] : undefined;
  if (known) return known;
  if (appError.status === 503)
    return (
      copy.unavailable ??
      'Dịch vụ liên quan đang tạm thời gián đoạn. Dữ liệu chưa thay đổi — vui lòng thử lại sau.'
    );
  switch (appError.category) {
    case 'forbidden':
      return copy.forbidden ?? 'Tài khoản không có quyền với mục này.';
    case 'not_found':
      return copy.notFound ?? 'Không tìm thấy mục này hoặc mục không hiển thị với doanh nghiệp.';
    case 'conflict':
      return copy.conflict ?? 'Trạng thái vừa thay đổi. Vui lòng tải lại và thử lại.';
    case 'validation':
      return copy.validation ?? 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.';
    default:
      return getErrorMessage(appError);
  }
}

/** Stable ProblemDetails `code` of a failed B2B call, when the Backend supplied one. */
const errorCode = (error: unknown) => normalizeError(error).code;

/** Version conflicts mean another participant changed the record: the caller reloads it. */
export const isVersionConflict = (error: unknown) =>
  errorCode(error)?.endsWith('_VERSION_CONFLICT') ?? false;

/** "Bạn" when the reader made the change, "Đối tác" otherwise; a former decline reads as a cancellation. */
export function meetingHistoryLabel(
  eventType: string,
  changedByAccountId: string | null,
  readerAccountId: string | undefined,
): string {
  const who =
    readerAccountId && changedByAccountId?.toLowerCase() === readerAccountId.toLowerCase()
      ? 'Bạn'
      : 'Đối tác';
  switch (eventType) {
    case 'CREATED':
      return `${who} đã tạo lịch hẹn`;
    case 'RESCHEDULED':
      return `${who} đã đổi thời gian`;
    case 'CONFIRMED':
      return `${who} đã đồng ý, lịch hẹn được xác nhận`;
    case 'CANCELLED':
    case 'DECLINED':
      return `${who} đã hủy lịch hẹn`;
    case 'COMPLETED':
      return `${who} đã đánh dấu đã diễn ra`;
    case 'EXPIRED':
      return 'Tự hủy do quá giờ chưa xác nhận';
    default:
      return eventType;
  }
}
