import { getErrorMessage, normalizeError } from '@/core/errors';
import type { StatusTone } from '@/shared/ui';
import type {
  ConnectionStatus,
  ConnectionView,
  ConnectionHistoryView,
  MeetingStatus,
  MessageView,
  NeedStatus,
  NeedType,
  NeedVisibility,
  OpportunitySourceType,
  OpportunityStatus,
  OpportunityVisibility,
  OutcomeResponse,
  OutcomeType,
  RequirementType,
  ConnectionSourceType,
  IntroductionStatus,
  InvitationStatus,
} from './contracts';

export interface Label {
  label: string;
  tone: StatusTone;
}

const unknown = (value: string): Label => ({ label: value, tone: 'neutral' });

export const NEED_TYPE_LABELS: Record<NeedType, string> = {
  BUY: 'Cần mua',
  FIND_PARTNER: 'Tìm đối tác',
  FIND_SUPPLIER: 'Tìm nhà cung cấp',
  DISTRIBUTION: 'Phân phối',
  SERVICE: 'Dịch vụ',
  OTHER: 'Khác',
};

export const NEED_VISIBILITY_LABELS: Record<NeedVisibility, string> = {
  PRIVATE: 'Riêng tư (chỉ doanh nghiệp)',
  ASSOCIATION_SCOPED: 'Trong hiệp hội đã chọn',
  CROSS_ASSOCIATION_OPT_IN: 'Liên hiệp hội (tự nguyện mở rộng)',
  PUBLIC: 'Công khai cho doanh nghiệp trên nền tảng',
};

const NEED_STATUS: Record<NeedStatus, Label> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  ACTIVE: { label: 'Đang hiển thị', tone: 'success' },
  PAUSED: { label: 'Tạm dừng', tone: 'warning' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'danger' },
};
export const needStatus = (value: string) => NEED_STATUS[value as NeedStatus] ?? unknown(value);

export const SOURCE_TYPE_LABELS: Record<OpportunitySourceType, string> = {
  EXTERNAL_BUYER: 'Người mua bên ngoài',
  TRADE_FAIR: 'Hội chợ thương mại',
  PARTNER_ORG: 'Tổ chức đối tác',
  OTHER: 'Khác',
};

export const OPPORTUNITY_VISIBILITY_LABELS: Record<OpportunityVisibility, string> = {
  INVITED_ONLY: 'Chỉ doanh nghiệp được mời',
  MEMBERS_ONLY: 'Hội viên của hiệp hội',
};

const OPPORTUNITY_STATUS: Record<OpportunityStatus, Label> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  OPEN: { label: 'Đang mở', tone: 'success' },
  CLOSED: { label: 'Đã đóng', tone: 'info' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
  EXPIRED: { label: 'Hết hạn', tone: 'warning' },
};
export const opportunityStatus = (value: string) =>
  OPPORTUNITY_STATUS[value as OpportunityStatus] ?? unknown(value);

export const REQUIREMENT_TYPE_LABELS: Record<RequirementType, string> = {
  INDUSTRY: 'Ngành nghề',
  CAPABILITY: 'Năng lực',
  MARKET: 'Thị trường',
  CERTIFICATION: 'Chứng nhận',
  OTHER: 'Khác',
};

const INVITATION_STATUS: Record<InvitationStatus, Label> = {
  PENDING: { label: 'Chờ phản hồi', tone: 'info' },
  ACCEPTED: { label: 'Đã nhận lời', tone: 'success' },
  DECLINED: { label: 'Đã từ chối', tone: 'neutral' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
};
export const invitationStatus = (value: string) =>
  INVITATION_STATUS[value as InvitationStatus] ?? unknown(value);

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
  PENDING: { label: 'Chờ chấp nhận', tone: 'info' },
  CONNECTED: { label: 'Đã kết nối', tone: 'success' },
  DECLINED: { label: 'Đã từ chối', tone: 'neutral' },
  BLOCKED: { label: 'Đã chặn', tone: 'danger' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
};
export const connectionStatus = (value: string) =>
  CONNECTION_STATUS[value as ConnectionStatus] ?? unknown(value);

export const CONNECTION_SOURCE_LABELS: Record<ConnectionSourceType, string> = {
  BUSINESS_NEED: 'Từ nhu cầu kinh doanh',
  TRADE_OPPORTUNITY: 'Từ cơ hội giao thương',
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

export const OUTCOME_TYPE_LABELS: Record<OutcomeType, string> = {
  FOLLOW_UP: 'Tiếp tục trao đổi',
  POTENTIAL_PARTNER: 'Đối tác tiềm năng',
  INTRODUCED: 'Đã giới thiệu thêm',
  NOT_SUITABLE: 'Chưa phù hợp',
  OTHER: 'Khác',
};

export const OUTCOME_RESPONSE_LABELS: Record<OutcomeResponse, string> = {
  CONFIRMED: 'Xác nhận',
  ACKNOWLEDGED: 'Ghi nhận',
  DISPUTED: 'Không đồng ý',
};

/** The other company of a connection, seen from the signed-in Company. */
export function counterpartOf(
  connection: Pick<ConnectionView, 'companyAId' | 'companyBId'>,
  own: string,
) {
  return connection.companyAId.toLowerCase() === own.toLowerCase()
    ? connection.companyBId
    : connection.companyAId;
}

/**
 * Representative accounts of the counterparty that the Backend has already disclosed to this
 * participant: the account that created the pending request (when they requested) or accepted it
 * (when we requested), and senders of their messages. There is no participant directory API.
 */
export function counterpartAccounts(
  connection: ConnectionView,
  own: string,
  history: readonly ConnectionHistoryView[],
  messages: readonly MessageView[],
): string[] {
  const theyRequested = connection.requestedByCompanyId.toLowerCase() !== own.toLowerCase();
  const fromHistory = history
    .filter((entry) =>
      theyRequested ? entry.toStatus === 'PENDING' : entry.toStatus === 'CONNECTED',
    )
    .map((entry) => entry.changedByAccountId)
    .filter((id): id is string => !!id);
  const fromMessages = messages
    .filter((message) => message.senderCompanyId.toLowerCase() !== own.toLowerCase())
    .map((message) => message.senderAccountId);
  return [...new Set([...fromHistory, ...fromMessages].map((id) => id.toLowerCase()))];
}

const CODE_MESSAGES: Record<string, string> = {
  ELIGIBLE_TENANT_MEMBERSHIP_REQUIRED:
    'Doanh nghiệp cần là hội viên đang hoạt động của hiệp hội này để dùng mạng lưới giao thương.',
  ACTIVE_COMPANY_PROJECTION_REQUIRED:
    'Doanh nghiệp chưa ở trạng thái hoạt động trên mạng lưới giao thương.',
  B2B_PERMISSION_REQUIRED: 'Tài khoản chưa được cấp quyền quản lý giao thương của hiệp hội.',
  ASSOCIATION_TENANT_ACTOR_REQUIRED: 'Thao tác chỉ dành cho quản trị/nhân sự của chính hiệp hội.',
  NEED_VERSION_CONFLICT: 'Nhu cầu vừa được cập nhật ở nơi khác. Dữ liệu mới nhất đã được tải lại.',
  CONNECTION_VERSION_CONFLICT: 'Kết nối vừa thay đổi. Dữ liệu mới nhất đã được tải lại.',
  MEETING_VERSION_CONFLICT: 'Lịch hẹn vừa thay đổi. Dữ liệu mới nhất đã được tải lại.',
  CONNECTION_STATE_CONFLICT: 'Trạng thái kết nối không cho phép thao tác này.',
  CONNECTION_RECIPIENT_REQUIRED: 'Chỉ doanh nghiệp nhận lời mời mới có thể chấp nhận hoặc từ chối.',
  CONNECTION_NOT_CONNECTED: 'Hai doanh nghiệp cần ở trạng thái đã kết nối.',
  CONNECTION_REOPEN_POLICY_REQUIRED:
    'Kết nối này đã kết thúc và không thể mở lại theo quy định hiện tại.',
  MESSAGING_RELATIONSHIP_NOT_ACTIVE: 'Chỉ trao đổi được khi hai doanh nghiệp đang kết nối.',
  MEETING_BOTH_COMPANIES_REQUIRED: 'Lịch hẹn cần người đại diện của cả hai doanh nghiệp.',
  INVALID_OR_DUPLICATE_MEETING_PARTICIPANT: 'Danh sách người tham gia không hợp lệ hoặc bị trùng.',
  MEETING_COMPLETION_NOT_ALLOWED: 'Chỉ đánh dấu hoàn thành lịch hẹn đã xác nhận và đã đến giờ.',
  MEETING_RESPONSE_CONFLICT: 'Bạn đã phản hồi lịch hẹn này.',
  MEETING_TERMINAL: 'Lịch hẹn đã kết thúc hoặc bị hủy.',
  OUTCOME_DISPUTE_COMMENT_REQUIRED: 'Vui lòng ghi rõ lý do khi không đồng ý với kết quả.',
  INVITATION_STATE_CONFLICT: 'Lời mời đã được phản hồi hoặc đã bị hủy.',
  INTRODUCTION_STATE_CONFLICT: 'Lời giới thiệu đã được phản hồi.',
  INTRODUCTION_RECIPIENT_REQUIRED: 'Chỉ doanh nghiệp được giới thiệu mới có thể phản hồi.',
  INVALID_NEED_SCOPES:
    'Chọn ít nhất một hiệp hội mà doanh nghiệp đang là hội viên cho phạm vi hiển thị này.',
  INVALID_NEED_VALIDITY_WINDOW:
    'Thời hạn hiệu lực không hợp lệ (ngày kết thúc phải sau ngày bắt đầu).',
  NEED_VALIDITY_ELAPSED: 'Nhu cầu đã quá thời hạn hiệu lực.',
  OPPORTUNITY_TERMINAL_STATE: 'Cơ hội đã kết thúc, không thể thay đổi.',
  INVALID_OPPORTUNITY_TRANSITION: 'Trạng thái cơ hội không cho phép thao tác này.',
  INVITED_COMPANY_REQUIRED: 'Chọn doanh nghiệp cần mời.',
  AI_B2B_MATCHING_CONTRACT_REQUIRED: 'Gợi ý bằng AI chưa khả dụng.',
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
  DUPLICATE_SAVED_OPPORTUNITY: 'Mục này đã có trong danh sách đã lưu.',
  DUPLICATE_OPPORTUNITY_INVITATION: 'Doanh nghiệp này đã được mời vào cơ hội.',
  OPPORTUNITY_NOT_AVAILABLE: 'Cơ hội không còn mở để phản hồi.',
  NEED_TERMINAL_STATE: 'Nhu cầu đã đóng hoặc hết hạn, không thể thay đổi.',
  INVALID_NEED_TRANSITION: 'Trạng thái nhu cầu không cho phép thao tác này.',
  MEETING_CONNECTED_CONNECTION_REQUIRED: 'Chỉ đặt lịch hẹn khi hai doanh nghiệp đang kết nối.',
  MEETING_CREATOR_REQUIRED: 'Chỉ người tạo lịch hẹn mới thực hiện được thao tác này.',
  MEETING_OWN_RESPONSE_REQUIRED: 'Bạn không nằm trong danh sách được mời của lịch hẹn này.',
  MEETING_PARTICIPANT_ACCOUNT_NOT_VERIFIED: 'Không xác minh được người đại diện được mời.',
  INVALID_MEETING_SCHEDULE:
    'Thời gian lịch hẹn không hợp lệ (kết thúc phải sau bắt đầu và ở tương lai).',
  INVALID_OFFLINE_MEETING_LOCATION: 'Lịch hẹn trực tiếp cần có địa điểm.',
  INVALID_MEETING_URL: 'Đường dẫn họp trực tuyến không hợp lệ.',
  OUTCOME_CONNECTION_STATE_NOT_ALLOWED: 'Kết nối hiện không cho phép ghi nhận kết quả.',
  OUTCOME_CONFIRMATION_CONFLICT: 'Doanh nghiệp đã phản hồi kết quả này.',
  BUSINESS_CARD_NOT_FOUND: 'Mã danh thiếp không hợp lệ, đã bị thu hồi hoặc đã hết hạn.',
  INVALID_BUSINESS_CARD_EXPIRY: 'Thời hạn danh thiếp phải ở tương lai.',
};

/** B2B ProblemDetails carry a stable `code`; fall back to status-based copy. */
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

export const shortId = (id: string | null | undefined) => (id ? `…${id.slice(-8)}` : '—');

/** Stable ProblemDetails `code` of a failed B2B call, when the Backend supplied one. */
export const errorCode = (error: unknown) => normalizeError(error).code;

/** Version conflicts mean another participant changed the record: the caller reloads it. */
export const isVersionConflict = (error: unknown) =>
  errorCode(error)?.endsWith('_VERSION_CONFLICT') ?? false;
