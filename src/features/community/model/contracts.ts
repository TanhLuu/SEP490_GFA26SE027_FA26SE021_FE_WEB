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

export const ARTICLE_VISIBILITIES = ['PUBLIC', 'MEMBERS_ONLY', 'TARGETED'] as const;
export type ArticleVisibility = (typeof ARTICLE_VISIBILITIES)[number];

/** Article `TARGETED` audience kinds (`ArticleAudience.Create`). */
export const ARTICLE_AUDIENCE_TYPES = [
  'MEMBERSHIP_TIER',
  'ORGANIZATION_UNIT',
  'COMPANY',
  'ACCOUNT',
] as const;
export type ArticleAudienceType = (typeof ARTICLE_AUDIENCE_TYPES)[number];

export const MEDIA_TYPES = ['IMAGE', 'FILE', 'VIDEO_LINK'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

export interface CategoryWriteRequest {
  name: string;
  description?: string | null;
}

export interface CategoryResponse {
  categoryId: string;
  tenantId: string;
  name: string;
  description: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
}

export interface AudienceTarget {
  audienceType: ArticleAudienceType;
  audienceId: string;
}

export interface MediaMetadata {
  mediaType: MediaType;
  fileName?: string | null;
  objectKey?: string | null;
  externalUrl?: string | null;
  sortOrder?: number;
}

export interface ArticleWriteRequest {
  title: string;
  body: string;
  visibility: ArticleVisibility;
  categoryId?: string | null;
  summary?: string | null;
  audiences?: AudienceTarget[];
  media?: MediaMetadata[];
}

export interface ArticleUpdateRequest {
  version: number;
  content: ArticleWriteRequest;
}

export interface AudienceResponse {
  articleAudienceId: string;
  audienceType: ArticleAudienceType;
  audienceId: string;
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
  articleId: string;
  tenantId: string;
  category: CategoryResponse | null;
  title: string;
  summary: string | null;
  body: string;
  status: ArticleStatus;
  visibility: ArticleVisibility;
  audiences: AudienceResponse[];
  media: MediaResponse[];
  authorAccountId: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface ArticleSummary {
  articleId: string;
  tenantId: string;
  categoryId: string | null;
  categoryName: string | null;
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
  status?: ArticleStatus;
  visibility?: ArticleVisibility;
  categoryId?: string;
  publishedFrom?: string;
  publishedTo?: string;
}

// ── Surveys ──────────────────────────────────────────────────────────────────────────────

export const SURVEY_STATUSES = ['DRAFT', 'OPEN', 'CLOSED', 'CANCELLED'] as const;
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
export const SURVEY_AUDIENCE_TYPES = [
  'ALL_MEMBERS',
  'MEMBERSHIP_TIER',
  'ORGANIZATION_UNIT',
  'COMPANY',
] as const;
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
  surveyId: string;
  title: string;
  description: string | null;
  anonymousResponse: boolean;
  opensAt: string | null;
  closesAt: string | null;
  questions: SurveyQuestionDto[];
}

export interface SurveyAnswerInput {
  questionId: string;
  textValue?: string | null;
  numberValue?: number | null;
  optionIds?: string[];
}

export interface SurveySubmissionReceipt {
  responseId: string;
  submittedAt: string;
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

export interface SurveyResults {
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
  options: VotingOptionInput[];
}

/** Eligibility criteria snapshotted when the session opens; empty lists mean no tier/unit filter. */
export interface VotingEligibilityRequest {
  membershipTierIds: string[];
  organizationUnitIds: string[];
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
  eligibilitySnapshottedAt: string | null;
  closedAt: string | null;
  publishedAt: string | null;
  createdByAccountId: string;
  createdAt: string;
  options: VotingOptionDto[];
}

export interface VotingSummary {
  votingSessionId: string;
  title: string;
  status: VotingStatus;
  opensAt: string;
  closesAt: string;
}

export interface VotingParticipationDto {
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
  options: VotingOptionResult[];
  decision: VotingDecision | null;
}
