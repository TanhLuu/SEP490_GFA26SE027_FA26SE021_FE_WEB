import type { StatusTone } from '@/shared/ui';
import type {
  ArticleStatus,
  ArticleVisibility,
  DecisionRule,
  NoticeAudienceType,
  NoticePriority,
  NoticeStatus,
  ResultVisibility,
  SurveyAudienceType,
  SurveyQuestionType,
  SurveyStatus,
  VotingPhase,
  VotingStatus,
} from './contracts';

export interface StatusLabel {
  label: string;
  tone: StatusTone;
}

const unknown = (value: string): StatusLabel => ({ label: value, tone: 'neutral' });

const ARTICLE_STATUS: Record<ArticleStatus, StatusLabel> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  PUBLISHED: { label: 'Đã xuất bản', tone: 'success' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'warning' },
};
export const articleStatus = (value: string) =>
  ARTICLE_STATUS[value as ArticleStatus] ?? unknown(value);

export const VISIBILITY_LABELS: Record<ArticleVisibility, string> = {
  PUBLIC: 'Công khai',
  MEMBERS_ONLY: 'Trong hiệp hội',
};
export const visibilityLabel = (value: string) =>
  VISIBILITY_LABELS[value as ArticleVisibility] ?? value;

export const AUDIENCE_LABELS: Record<SurveyAudienceType, string> = {
  ALL_MEMBERS: 'Tất cả hội viên',
  MEMBERSHIP_PACKAGE: 'Gói hội viên',
};

const LIFECYCLE: Record<SurveyStatus | VotingStatus, StatusLabel> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  SCHEDULED: { label: 'Chưa đến giờ mở', tone: 'info' },
  OPEN: { label: 'Đang mở', tone: 'success' },
  CLOSED: { label: 'Đã đóng', tone: 'info' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
};
export const surveyStatus = (value: string) => LIFECYCLE[value as SurveyStatus] ?? unknown(value);

/** A draft whose time has passed: it cannot be opened or published until its times are fixed. */
export const draftExpired = (status: string, deadline: string | null | undefined, now: number) =>
  status === 'DRAFT' && !!deadline && now >= Date.parse(deadline);
export const votingStatus = (value: string) => LIFECYCLE[value as VotingStatus] ?? unknown(value);

const VOTING_PHASE: Record<VotingPhase, StatusLabel> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  SCHEDULED: { label: 'Chưa đến giờ mở', tone: 'info' },
  PREPARING: { label: 'Đang chốt danh sách', tone: 'warning' },
  VOTING: { label: 'Đang bỏ phiếu', tone: 'success' },
  CLOSED: { label: 'Đã đóng', tone: 'info' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
};
/**
 * An open session past its closing time: no ballot is accepted any more, and the lifecycle worker closes it (or cancels
 * it, without a voter list) within moments. The Backend keeps it OPEN until then; the page says what it means now.
 */
export const votingTimeUp = (session: { status: string; closesAt: string }, now: number) =>
  session.status === 'OPEN' && now >= Date.parse(session.closesAt);
const TIME_UP: StatusLabel = { label: 'Đã hết thời gian bỏ phiếu', tone: 'neutral' };
/** Badge by the Backend's phase; falls back to the stored status for an older response without one. */
export const votingBadge = (
  session: { status: string; phase?: VotingPhase | null; closesAt: string },
  now: number,
) =>
  votingTimeUp(session, now)
    ? TIME_UP
    : ((session.phase ? VOTING_PHASE[session.phase] : undefined) ?? votingStatus(session.status));

export const QUESTION_TYPE_LABELS: Record<SurveyQuestionType, string> = {
  SINGLE_CHOICE: 'Chọn một',
  MULTIPLE_CHOICE: 'Chọn nhiều',
  TEXT: 'Trả lời tự do',
  RATING: 'Đánh giá (điểm)',
  NUMBER: 'Số',
};

export const RESULT_VISIBILITY_LABELS: Record<ResultVisibility, string> = {
  INTERNAL_ONLY: 'Chỉ hiển thị trong trang quản trị',
  PUBLISHED_AFTER_CLOSE: 'Tự động công bố kết quả cho hội viên trong hiệp hội',
};

export const DECISION_RULE_LABELS: Record<DecisionRule, string> = {
  NONE: 'Không áp dụng quy tắc quyết định',
  HIGHEST_VOTES: 'Nhiều phiếu nhất',
  SIMPLE_MAJORITY: 'Đa số quá bán (> 50%)',
  SUPERMAJORITY_PERCENT: 'Đa số theo ngưỡng %',
};

export const NOTICE_PRIORITY_LABELS: Record<NoticePriority, string> = {
  NORMAL: 'Thông thường',
  IMPORTANT: 'Quan trọng',
};

export const NOTICE_AUDIENCE_LABELS: Record<NoticeAudienceType, string> = {
  ALL_MEMBERS: 'Tất cả hội viên',
  MEMBERSHIP_PACKAGE: 'Theo gói hội viên',
  EXPIRING_MEMBERS: 'Hội viên sắp hết hạn',
};

const NOTICE_STATUS: Record<NoticeStatus, StatusLabel> = {
  SENDING: { label: 'Đang gửi', tone: 'info' },
  SENT: { label: 'Đã gửi', tone: 'success' },
};
export const noticeStatus = (value: string) =>
  NOTICE_STATUS[value as NoticeStatus] ?? unknown(value);

/** Read rate as "read / recipients (percent)"; a dash before anyone received the notice. */
export function readRate(read: number, total: number): string {
  if (total <= 0) return '—';
  const percent = Math.round((read / total) * 100);
  return `${read.toLocaleString('vi-VN')} / ${total.toLocaleString('vi-VN')} (${percent}%)`;
}
