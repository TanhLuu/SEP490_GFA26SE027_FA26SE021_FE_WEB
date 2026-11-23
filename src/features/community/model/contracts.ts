/**
 * Community & Event service DTOs (community-event-service Application contracts, camelCase JSON).
 * Verified against Backend `feature/integration_BackendCoreExperiences-final` controllers and records.
 * Timestamps are ISO-8601 UTC strings; IDs are UUID strings.
 */

/** `PageResult<T>`: every Community list endpoint. */
export interface CommunityPage<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface PageQuery {
  page: number;
  pageSize: number;
}

// ── Content ──────────────────────────────────────────────────────────────────────────────

export const ARTICLE_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

export const ARTICLE_VISIBILITIES = ['PUBLIC', 'MEMBERS_ONLY'] as const;
export type ArticleVisibility = (typeof ARTICLE_VISIBILITIES)[number];

export type MediaType = 'IMAGE' | 'FILE' | 'VIDEO_LINK';

export interface MediaMetadata {
  mediaType: MediaType;
  fileName?: string | null;
  objectKey?: string | null;
  externalUrl?: string | null;
  sortOrder?: number;
}

export interface ArticleWriteRequest {
  bodyFormat?: 'TEXT' | 'MARKDOWN';
  coverObjectKey?: string | null;
  title: string;
  body: string;
  visibility: ArticleVisibility;
  summary?: string | null;
  media?: MediaMetadata[];
}

export interface ArticleUpdateRequest {
  version: number;
  content: ArticleWriteRequest;
}

export interface MediaResponse {
  articleMediaId: string;
  mediaType: MediaType;
  fileName: string | null;
  objectKey: string | null;
  externalUrl: string | null;
  sortOrder: number;
}

export interface ArticleResponse {
  bodyFormat?: 'TEXT' | 'MARKDOWN';
  coverObjectKey?: string | null;
  articleId: string;
  tenantId: string;
  title: string;
  summary: string | null;
  body: string;
  status: ArticleStatus;
  visibility: ArticleVisibility;
  media: MediaResponse[];
  authorAccountId: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface ArticleSummary {
  coverObjectKey?: string | null;
  articleId: string;
  tenantId: string;
  title: string;
  summary: string | null;
  status: ArticleStatus;
  visibility: ArticleVisibility;
  publishedAt: string | null;
  createdAt: string;
  version: number;
}

/** `ContentQuery` (management list and consumer feed; the feed accepts PUBLISHED only). */
export interface ContentQuery extends PageQuery {
  search?: string;
  status?: ArticleStatus;
  visibility?: ArticleVisibility;
  publishedFrom?: string;
  publishedTo?: string;
}

// ── Surveys ──────────────────────────────────────────────────────────────────────────────

export const SURVEY_STATUSES = ['DRAFT', 'SCHEDULED', 'OPEN', 'CLOSED', 'CANCELLED'] as const;
export type SurveyStatus = (typeof SURVEY_STATUSES)[number];

export const SURVEY_QUESTION_TYPES = [
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'TEXT',
  'RATING',
  'NUMBER',
] as const;
export type SurveyQuestionType = (typeof SURVEY_QUESTION_TYPES)[number];

/** Survey audiences (`SurveyAudience.Create`): ALL_MEMBERS carries no ID and must be alone. */
export const SURVEY_AUDIENCE_TYPES = ['ALL_MEMBERS', 'MEMBERSHIP_PACKAGE'] as const;
export type SurveyAudienceType = (typeof SURVEY_AUDIENCE_TYPES)[number];

export interface SurveyAudienceInput {
  audienceType: SurveyAudienceType;
  audienceId?: string | null;
}

export interface SurveyOptionInput {
  optionText: string;
  sortOrder: number;
}

export interface SurveyQuestionInput {
  questionText: string;
  questionType: SurveyQuestionType;
  isRequired: boolean;
  sortOrder: number;
  options?: SurveyOptionInput[];
}

export interface SurveyWriteRequest {
  title: string;
  description?: string | null;
  anonymousResponse: boolean;
  opensAt?: string | null;
  closesAt?: string | null;
  audiences: SurveyAudienceInput[];
  questions: SurveyQuestionInput[];
}

export interface SurveyOptionDto {
  optionId: string;
  optionText: string;
  sortOrder: number;
}

export interface SurveyQuestionDto {
  questionId: string;
  questionText: string;
  questionType: SurveyQuestionType;
  isRequired: boolean;
  sortOrder: number;
  options: SurveyOptionDto[];
}

export interface SurveyDto {
  surveyId: string;
  tenantId: string;
  title: string;
  description: string | null;
  status: SurveyStatus;
  anonymousResponse: boolean;
  opensAt: string | null;
  closesAt: string | null;
  createdByAccountId: string;
  createdAt: string;
  audiences: SurveyAudienceInput[];
  questions: SurveyQuestionDto[];
}

export interface SurveySummary {
  questionCount?: number;
  alreadySubmitted?: boolean;
  surveyId: string;
  tenantId: string;
  title: string;
  status: SurveyStatus;
  anonymousResponse: boolean;
  opensAt: string | null;
  closesAt: string | null;
  createdAt: string;
}

/** Participant view of an OPEN survey (`GET surveys/{id}/participation`). */
export interface SurveyParticipationDto {
  alreadySubmitted?: boolean;
  surveyId: string;
  title: string;
  description: string | null;
  anonymousResponse: boolean;
  opensAt: string | null;
  closesAt: string | null;
  questions: SurveyQuestionDto[];
  /** Display status: OPEN, SCHEDULED, CLOSED or CANCELLED. */
  status?: string;
}

export interface SurveyAnswerInput {
  questionId: string;
  textValue?: string | null;
  numberValue?: number | null;
  optionIds?: string[];
}

export interface SurveySubmissionReceipt {
  alreadySubmitted?: boolean;
  responseId: string | null;
  submittedAt: string | null;
}

export interface SurveyOptionResult {
  optionId: string;
  optionText: string;
  count: number;
  percentage: number | null;
}

export interface SurveyQuestionResult {
  questionId: string;
  questionText: string;
  questionType: SurveyQuestionType;
  answeredCount: number;
  numericCount: number;
  average: number | null;
  options: SurveyOptionResult[];
}

export interface SurveyTextAnswer {
  text: string;
}

export interface SurveyResponseDetail {
  responseId: string;
  accountId: string | null;
  companyId: string | null;
  companyName: string | null;
  accountName: string | null;
  submittedAt: string;
  answers: {
    questionId: string;
    textValue: string | null;
    numberValue: number | null;
    optionIds: string[];
  }[];
}

export interface SurveyResults {
  participatingCompanies?: number | null;
  eligibleCompanies?: number | null;
  eligibleParticipatingCompanies?: number | null;
  participationRate?: number | null;
  surveyId: string;
  totalResponses: number;
  questions: SurveyQuestionResult[];
}

// ── Voting ───────────────────────────────────────────────────────────────────────────────

export const VOTING_STATUSES = ['DRAFT', 'OPEN', 'CLOSED', 'CANCELLED'] as const;
export type VotingStatus = (typeof VOTING_STATUSES)[number];

export const RESULT_VISIBILITIES = ['INTERNAL_ONLY', 'PUBLISHED_AFTER_CLOSE'] as const;
export type ResultVisibility = (typeof RESULT_VISIBILITIES)[number];

export const DECISION_RULES = [
  'NONE',
  'HIGHEST_VOTES',
  'SIMPLE_MAJORITY',
  'SUPERMAJORITY_PERCENT',
] as const;
export type DecisionRule = (typeof DECISION_RULES)[number];

export interface VotingOptionInput {
  optionText: string;
  sortOrder: number;
}

export interface VotingWriteRequest {
  title: string;
  description?: string | null;
  opensAt: string;
  closesAt: string;
  resultVisibility: ResultVisibility;
  decisionRule: DecisionRule;
  /** Only for SUPERMAJORITY_PERCENT: > 0, ≤ 100, at most two decimals. Otherwise null. */
  thresholdPercent?: number | null;
  minimumTurnoutPercent?: number | null;
  options: VotingOptionInput[];
}

/** All active, unexpired members are snapshotted by the service. */
export type VotingEligibilityRequest = Record<string, never>;
export interface VotingParticipant {
  membershipId: string;
  companyName: string;
  hasVoted: boolean;
}

export interface VotingOptionDto {
  votingOptionId: string;
  optionText: string;
  sortOrder: number;
}

export interface VotingDto {
  votingSessionId: string;
  tenantId: string;
  title: string;
  description: string | null;
  status: VotingStatus;
  opensAt: string;
  closesAt: string;
  resultVisibility: ResultVisibility;
  decisionRule: DecisionRule;
  thresholdPercent: number | null;
  minimumTurnoutPercent?: number | null;
  eligibilitySnapshottedAt: string | null;
  closedAt: string | null;
  publishedAt: string | null;
  createdByAccountId: string;
  createdAt: string;
  options: VotingOptionDto[];
}

export interface VotingSummary {
  hasVoted?: boolean;
  votingSessionId: string;
  title: string;
  status: VotingStatus;
  opensAt: string;
  closesAt: string;
}

export interface VotingParticipationDto {
  description?: string | null;
  decisionRule?: DecisionRule | null;
  thresholdPercent?: number | null;
  minimumTurnoutPercent?: number | null;
  votingSessionId: string;
  title: string;
  status: VotingStatus;
  eligible: boolean;
  hasVoted: boolean;
  opensAt: string;
  closesAt: string;
  options: VotingOptionDto[];
}

export interface VoteReceipt {
  accepted: boolean;
  votedAt: string;
}

export interface VotingOptionResult {
  votingOptionId: string;
  optionText: string;
  count: number;
  percentage: number;
}

export interface VotingDecision {
  rule: DecisionRule;
  qualifyingOptionIds: string[];
  isTie: boolean;
}

/** Aggregate results only: no voter identity is ever part of this contract. */
export interface VotingResults {
  votingSessionId: string;
  totalEligible: number;
  totalVotesCast: number;
  turnoutPercentage: number;
  minimumTurnoutPercent?: number | null;
  requiredVotes?: number;
  quorumReached?: boolean;
  recognized?: boolean;
  options: VotingOptionResult[];
  decision: VotingDecision | null;
}

// ── Association notices ──────────────────────────────────────────────────────────────────

export const NOTICE_PRIORITIES = ['NORMAL', 'IMPORTANT'] as const;
export type NoticePriority = (typeof NOTICE_PRIORITIES)[number];
export const NOTICE_AUDIENCES = ['ALL_MEMBERS', 'MEMBERSHIP_PACKAGE', 'EXPIRING_MEMBERS'] as const;
export type NoticeAudienceType = (typeof NOTICE_AUDIENCES)[number];
/** SENDING while recipients are being frozen page by page; SENT once every page was delivered. */
export type NoticeStatus = 'SENDING' | 'SENT';

/** `POST /notices`: sent immediately in-app (and push); there is no draft. */
export interface NoticeWriteRequest {
  title: string;
  body: string;
  priority: NoticePriority;
  audienceType: NoticeAudienceType;
  packageIds?: string[];
  expiringWithinDays?: number;
}

export interface NoticeDto {
  noticeId: string;
  tenantId: string;
  title: string;
  body: string;
  priority: NoticePriority;
  audienceType: NoticeAudienceType;
  packageIds: string[];
  expiringWithinDays: number | null;
  status: NoticeStatus;
  recipientCount: number;
  readCount: number;
  reminderCount: number;
  lastRemindedAt: string | null;
  /** Why "remind unread" is unavailable now (NOTICE_REMINDER_LIMIT, …), or null when allowed. */
  reminderBlockedBy: string | null;
  createdAt: string;
  sentAt: string | null;
  version: number;
}

export interface NoticeRecipient {
  companyId: string;
  companyName: string | null;
  accountId: string;
  deliveredAt: string;
  readAt: string | null;
}

/** A notice as its recipient sees it (`/my-notices`). */
export interface MemberNotice {
  noticeId: string;
  tenantId: string;
  title: string;
  body: string;
  priority: NoticePriority;
  deliveredAt: string;
  readAt: string | null;
}
