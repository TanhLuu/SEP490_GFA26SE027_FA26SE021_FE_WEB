/**
 * B2B Networking DTOs (b2b-networking-service API/Application records, camelCase JSON), verified
 * against Backend `feature/integration_BackendCoreExperiences-final` @ b2b44e6. Enumerations are
 * the domain's literal sets. IDs are UUID strings and timestamps ISO-8601 UTC.
 */

/** `PagedResult<T>` of every B2B list endpoint. */
export interface B2BPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

// ── Company directory ────────────────────────────────────────────────────────────────────

export interface IndustryView {
  industryId: string;
  industryName: string;
  isPrimary: boolean;
}

export interface CapabilityView {
  capabilityId: string;
  name: string;
  description: string;
}

export interface CompanyView {
  companyId: string;
  displayName: string;
  description: string | null;
  logoObjectKey: string | null;
  industries: IndustryView[];
  capabilities: CapabilityView[];
}

// ── Business needs ───────────────────────────────────────────────────────────────────────

export const NEED_TYPES = [
  'BUY',
  'FIND_PARTNER',
  'FIND_SUPPLIER',
  'DISTRIBUTION',
  'SERVICE',
  'OTHER',
] as const;
export type NeedType = (typeof NEED_TYPES)[number];

export const NEED_VISIBILITIES = [
  'PRIVATE',
  'ASSOCIATION_SCOPED',
  'CROSS_ASSOCIATION_OPT_IN',
  'PUBLIC',
] as const;
export type NeedVisibility = (typeof NEED_VISIBILITIES)[number];

export const NEED_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED', 'CLOSED', 'EXPIRED'] as const;
export type NeedStatus = (typeof NEED_STATUSES)[number];

export interface BusinessNeedInput {
  title: string;
  description: string;
  needType: NeedType;
  visibility: NeedVisibility;
  validFrom?: string | null;
  validUntil?: string | null;
  /** Required (non-empty) for ASSOCIATION_SCOPED and CROSS_ASSOCIATION_OPT_IN. */
  associationScopeTenantIds?: string[];
}

export interface BusinessNeedView {
  businessNeedId: string;
  companyId: string;
  createdByAccountId: string;
  title: string;
  description: string;
  needType: NeedType;
  visibility: NeedVisibility;
  status: NeedStatus;
  validFrom: string | null;
  validUntil: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  associationScopeTenantIds: string[];
}

// ── Trade opportunities ──────────────────────────────────────────────────────────────────

export const OPPORTUNITY_SOURCE_TYPES = [
  'EXTERNAL_BUYER',
  'TRADE_FAIR',
  'PARTNER_ORG',
  'OTHER',
] as const;
export type OpportunitySourceType = (typeof OPPORTUNITY_SOURCE_TYPES)[number];

export const OPPORTUNITY_VISIBILITIES = ['INVITED_ONLY', 'MEMBERS_ONLY'] as const;
export type OpportunityVisibility = (typeof OPPORTUNITY_VISIBILITIES)[number];

export const OPPORTUNITY_STATUSES = ['DRAFT', 'OPEN', 'CLOSED', 'CANCELLED', 'EXPIRED'] as const;
export type OpportunityStatus = (typeof OPPORTUNITY_STATUSES)[number];

export const REQUIREMENT_TYPES = [
  'INDUSTRY',
  'CAPABILITY',
  'MARKET',
  'CERTIFICATION',
  'OTHER',
] as const;
export type RequirementType = (typeof REQUIREMENT_TYPES)[number];

export interface RequirementInput {
  requirementType: RequirementType;
  requirementText: string;
  isMandatory: boolean;
}

export interface TradeOpportunityInput {
  title: string;
  description: string;
  sourceType: OpportunitySourceType;
  visibility: OpportunityVisibility;
  externalPartyName?: string | null;
  validUntil?: string | null;
  requirements?: RequirementInput[];
}

export interface RequirementView {
  requirementId: string;
  requirementType: RequirementType;
  requirementText: string;
  isMandatory: boolean;
}

export interface TradeOpportunityView {
  tradeOpportunityId: string;
  tenantId: string;
  createdByAccountId: string;
  title: string;
  description: string;
  sourceType: OpportunitySourceType;
  externalPartyName: string | null;
  visibility: OpportunityVisibility;
  status: OpportunityStatus;
  validUntil: string | null;
  createdAt: string;
  updatedAt: string;
  requirements: RequirementView[];
}

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';

export interface InvitationView {
  opportunityInvitationId: string;
  tradeOpportunityId: string;
  companyId: string;
  invitedByAccountId: string;
  status: InvitationStatus;
  invitedAt: string;
  respondedAt: string | null;
}

export const SAVED_OBJECT_TYPES = ['BUSINESS_NEED', 'TRADE_OPPORTUNITY'] as const;
export type SavedObjectType = (typeof SAVED_OBJECT_TYPES)[number];

export interface SavedOpportunityView {
  savedOpportunityId: string;
  objectType: SavedObjectType;
  objectId: string;
  savedAt: string;
  title: string;
}

// ── Introductions and connections ────────────────────────────────────────────────────────

export type IntroducerType = 'ASSOCIATION' | 'BUSINESS' | 'SYSTEM_SUGGESTION';
export type IntroductionStatus = 'PROPOSED' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';

export interface IntroductionView {
  introductionId: string;
  introducerType: IntroducerType;
  introducerId: string | null;
  fromCompanyId: string;
  toCompanyId: string;
  businessNeedId: string | null;
  tradeOpportunityId: string | null;
  message: string | null;
  status: IntroductionStatus;
  createdAt: string;
}

export interface AssociationIntroductionInput {
  fromCompanyId: string;
  toCompanyId: string;
  businessNeedId?: string | null;
  tradeOpportunityId?: string | null;
  message?: string | null;
}

export interface BusinessIntroductionInput extends AssociationIntroductionInput {
  tenantId: string;
}

export const CONNECTION_STATUSES = [
  'PENDING',
  'CONNECTED',
  'DECLINED',
  'BLOCKED',
  'CLOSED',
] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

export const CONNECTION_SOURCE_TYPES = [
  'BUSINESS_NEED',
  'TRADE_OPPORTUNITY',
  'INTRODUCTION',
  'EVENT',
  'DIRECT',
] as const;
export type ConnectionSourceType = (typeof CONNECTION_SOURCE_TYPES)[number];

export interface ConnectionRequestInput {
  targetCompanyId: string;
  tenantId: string;
  sourceType: ConnectionSourceType;
  sourceRefId?: string | null;
  reason?: string | null;
}

export interface ConnectionView {
  connectionId: string;
  companyAId: string;
  companyBId: string;
  requestedByCompanyId: string;
  status: ConnectionStatus;
  requestedAt: string;
  connectedAt: string | null;
  closedAt: string | null;
  version: number;
}

export interface ConnectionContextView {
  connectionContextId: string;
  connectionId: string;
  tenantId: string | null;
  sourceType: ConnectionSourceType;
  sourceRefId: string | null;
  createdAt: string;
}

export interface ConnectionDetailView {
  connection: ConnectionView;
  contexts: B2BPage<ConnectionContextView>;
}

export interface ConnectionHistoryView {
  connectionHistoryId: string;
  connectionId: string;
  fromStatus: ConnectionStatus | null;
  toStatus: ConnectionStatus;
  changedByAccountId: string | null;
  reason: string | null;
  occurredAt: string;
}

export type ConnectionCommand = 'accept' | 'decline' | 'close' | 'block';

// ── Messaging ────────────────────────────────────────────────────────────────────────────

export interface ConversationView {
  conversationId: string;
  connectionId: string;
  companyAId: string;
  companyBId: string;
  status: 'ACTIVE' | 'ARCHIVED' | 'CLOSED';
  createdAt: string;
}

export interface AttachmentView {
  messageAttachmentId: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  checksumSha256: string;
}

export interface ReceiptView {
  deliveredAt: string | null;
  readAt: string | null;
}

export interface MessageView {
  messageId: string;
  conversationId: string;
  senderAccountId: string;
  senderCompanyId: string;
  messageType: 'TEXT' | 'SYSTEM' | 'FILE';
  content: string | null;
  replyToMessageId: string | null;
  sentAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  attachments: AttachmentView[];
  ownReceipt: ReceiptView | null;
  partnerReceipt: ReceiptView | null;
}

export interface UnreadCountView {
  count: number;
}

// ── Meetings ─────────────────────────────────────────────────────────────────────────────

export type MeetingType = 'ONLINE' | 'OFFLINE';
export const MEETING_STATUSES = [
  'PROPOSED',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export interface ParticipantIdentity {
  companyId: string;
  accountId: string;
}

export interface CreateMeetingInput {
  title: string;
  description?: string | null;
  meetingType: MeetingType;
  locationText?: string | null;
  meetingUrl?: string | null;
  startsAt: string;
  endsAt: string;
  invitedParticipants: ParticipantIdentity[];
}

export interface MeetingView {
  meetingId: string;
  connectionId: string;
  title: string;
  description: string | null;
  meetingType: MeetingType;
  locationText: string | null;
  meetingUrl: string | null;
  startsAt: string;
  endsAt: string;
  status: MeetingStatus;
  createdByAccountId: string;
  createdAt: string;
  version: number;
}

export interface MeetingParticipantView {
  meetingParticipantId: string;
  meetingId: string;
  companyId: string;
  accountId: string;
  responseStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  respondedAt: string | null;
}

export interface MeetingHistoryView {
  meetingHistoryId: string;
  meetingId: string;
  eventType: string;
  details: string | null;
  changedByAccountId: string | null;
  occurredAt: string;
}

export interface MeetingDetailView {
  meeting: MeetingView;
  participants: MeetingParticipantView[];
}

// ── Outcomes ─────────────────────────────────────────────────────────────────────────────

export const OUTCOME_TYPES = [
  'FOLLOW_UP',
  'POTENTIAL_PARTNER',
  'INTRODUCED',
  'NOT_SUITABLE',
  'OTHER',
] as const;
export type OutcomeType = (typeof OUTCOME_TYPES)[number];

export const OUTCOME_RESPONSES = ['CONFIRMED', 'DISPUTED', 'ACKNOWLEDGED'] as const;
export type OutcomeResponse = (typeof OUTCOME_RESPONSES)[number];

export interface OutcomeConfirmationView {
  outcomeConfirmationId: string;
  connectionOutcomeId: string;
  companyId: string;
  status: OutcomeResponse;
  comment: string | null;
  confirmedAt: string;
}

export interface OutcomeView {
  connectionOutcomeId: string;
  connectionId: string;
  reportedByCompanyId: string;
  outcomeType: OutcomeType;
  summary: string | null;
  reportedAt: string;
  confirmations: OutcomeConfirmationView[];
  counterpartyConfirmationStatus: OutcomeResponse | null;
  isBilaterallyConfirmed: boolean;
}

// ── Business cards ───────────────────────────────────────────────────────────────────────

export interface BusinessCardView {
  businessCardId: string;
  companyId: string;
  displayName: string;
  positionTitle: string | null;
  status: 'ACTIVE' | 'REVOKED';
  issuedAt: string;
  expiresAt: string | null;
}

/** Returned once at issuance; the QR token is never readable again afterwards. */
export interface IssuedBusinessCardView {
  card: BusinessCardView;
  qrToken: string;
}

export interface BusinessCardQrView {
  businessCardId: string;
  companyId: string;
  displayName: string;
  positionTitle: string | null;
  companyDisplayName: string;
}

// ── Interaction history (own Company, read-only) ─────────────────────────────────────────

export type InteractionKind =
  | 'INTRODUCTION'
  | 'CONNECTION_REQUEST'
  | 'CONNECTION_CONTEXT'
  | 'CONNECTION_TRANSITION'
  | 'MEETING_EVENT'
  | 'CONNECTION_OUTCOME'
  | 'OUTCOME_CONFIRMATION';

export interface InteractionView {
  entryId: string;
  kind: InteractionKind;
  resourceId: string;
  occurredAt: string;
  status: string | null;
  tenantId: string | null;
  sourceType: string | null;
  sourceRefId: string | null;
}
