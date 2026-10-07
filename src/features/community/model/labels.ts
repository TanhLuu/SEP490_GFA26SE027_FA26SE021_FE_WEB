import type { StatusTone } from '@/shared/ui';
import type {
  ArticleAudienceType,
  ArticleStatus,
  ArticleVisibility,
  DecisionRule,
  ResultVisibility,
  SurveyAudienceType,
  SurveyQuestionType,
  SurveyStatus,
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
  MEMBERS_ONLY: 'Chỉ hội viên',
  TARGETED: 'Nhóm mục tiêu',
};
export const visibilityLabel = (value: string) =>
  VISIBILITY_LABELS[value as ArticleVisibility] ?? value;

export const AUDIENCE_LABELS: Record<ArticleAudienceType | SurveyAudienceType, string> = {
  ALL_MEMBERS: 'Tất cả hội viên',
  MEMBERSHIP_TIER: 'Hạng hội viên',
  ORGANIZATION_UNIT: 'Đơn vị',
  COMPANY: 'Doanh nghiệp',
  ACCOUNT: 'Tài khoản',
};

const LIFECYCLE: Record<SurveyStatus | VotingStatus, StatusLabel> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  OPEN: { label: 'Đang mở', tone: 'success' },
  CLOSED: { label: 'Đã đóng', tone: 'info' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
};
export const surveyStatus = (value: string) => LIFECYCLE[value as SurveyStatus] ?? unknown(value);
export const votingStatus = (value: string) => LIFECYCLE[value as VotingStatus] ?? unknown(value);

export const QUESTION_TYPE_LABELS: Record<SurveyQuestionType, string> = {
  SINGLE_CHOICE: 'Chọn một',
  MULTIPLE_CHOICE: 'Chọn nhiều',
  TEXT: 'Trả lời tự do',
  RATING: 'Đánh giá (điểm)',
  NUMBER: 'Số',
};

export const RESULT_VISIBILITY_LABELS: Record<ResultVisibility, string> = {
  INTERNAL_ONLY: 'Chỉ nội bộ hiệp hội',
  PUBLISHED_AFTER_CLOSE: 'Công bố cho người được biểu quyết sau khi đóng',
};

export const DECISION_RULE_LABELS: Record<DecisionRule, string> = {
  NONE: 'Không áp dụng quy tắc quyết định',
  HIGHEST_VOTES: 'Nhiều phiếu nhất',
  SIMPLE_MAJORITY: 'Đa số quá bán (> 50%)',
  SUPERMAJORITY_PERCENT: 'Đa số theo ngưỡng %',
};
