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
}

export interface CompanyConnectionView {
  connectionId: string;
  status: ConnectionStatus;
  isIncoming: boolean;
}

export interface CompanyView {
  companyId: string;
  displayName: string;
  description: string | null;
  logoObjectKey: string | null;
  connection?: CompanyConnectionView | null;
  industries: IndustryView[];
}

// ── AI partner recommendations ───────────────────────────────────────────────────────────

/** One eligible member company ranked by the AI Service (keyword relevance, no LLM). */
export interface CompanyRecommendationView {
  companyId: string;
  displayName: string;
  description: string;
  industries: IndustryView[];
  rank: number;
  lexicalScore: number;
  relatedPost?: {
    businessNeedId: string;
    title: string;
    direction: NeedType;
    /** The partner's own product specification, shown beside yours; not compared. */
    specification?: string | null;
  } | null;
  scoreKind?: 'LEXICAL_FTS' | 'EMBEDDING_COSINE';
  /** Trade terms compared with the related post; separate from the relevance score. */
  conditions?: TradeCondition[] | null;
}

/**
 * One trade term compared between the user's post and the partner's related post, judged for the
 * post owner (a buyer: is the need covered; a seller: is the whole offer taken). MIN_ORDER only
 * appears when the selling post states a minimum order.
 */
export interface TradeCondition {
  code: 'PRICE' | 'QUANTITY' | 'MIN_ORDER' | 'TIME';
  status: 'MET' | 'NOT_MET' | 'UNKNOWN';
  detail: string;
}

export interface RecommendationsView {
  tenantId: string;
  subjectType: 'NEED';
  subjectId: string;
  rankingMethod: string;
  explanationStatus: string;
  items: CompanyRecommendationView[];
  supplyPlan?: SupplyPlanView | null;
}

/** One partner's share of a plan; quantities and unitPrice are in the post owner's unit. */
export interface SupplyPlanPart {
  companyId: string;
  displayName: string;
  rank: number;
  businessNeedId: string;
  postTitle: string;
  specification?: string | null;
  location?: string | null;
  /** The partner's amount, with the original unit when it was converted. */
  partnerQuantityText: string;
  availableQuantity: number;
  allocatedQuantity: number;
  sharePercent: number;
  minOrderQuantity?: number | null;
  timeStatus: TradeCondition['status'];
  priceStatus: TradeCondition['status'];
  /** The partner's unit price (sourcing) or unit budget (distribution); null when not per unit. */
  unitPrice?: number | null;
  /** Cost (sourcing) or revenue (distribution) of this part; null when it cannot be computed. */
  partAmount?: number | null;
}

/**
 * Advisory plan over the most relevant suggestions: combine suppliers for a BUY post or spread a
 * SELL offer over buyers. Nothing is ordered, reserved or sent; notes are full Vietnamese sentences.
 */
export interface SupplyPlanView {
  mode: 'BUYER_SOURCING' | 'SELLER_DISTRIBUTION';
  status: 'NOT_APPLICABLE' | 'SINGLE_PARTNER' | 'COMBINED' | 'PARTIAL';
  reason?: 'MISSING_QUANTITY' | 'MISSING_UNIT' | 'LOT_PRICE' | 'NO_COMPARABLE_PARTNER' | null;
  targetQuantity?: number | null;
  unitName?: string | null;
  allocatedQuantity: number;
  coveragePercent: number;
  sufficientPartnerCount: number;
  parts: SupplyPlanPart[];
  estimatedAmount?: number | null;
  budget?: number | null;
  amountStatus?: TradeCondition['status'] | null;
  notes: string[];
}

/** A partner from the stored list, re-checked against current eligibility when read. */
export interface StoredCompanyRecommendationView extends CompanyRecommendationView {
  /** When this partner was first suggested for the need. */
  firstRecommendedAt: string | null;
  /** Suggested for the need and not yet seen by the owner. */
  isNew: boolean;
}

/**
 * Stored suggestions kept current by the Backend in the background. READY once generated,
 * PENDING before the first list; `refreshing` while a newer list is computed; `lastErrorCode`
 * explains a failed refresh (the previous list is still shown).
 */
export interface StoredRecommendationsView {
  tenantId: string;
  subjectType: 'NEED';
  subjectId: string;
  rankingMethod: string;
  explanationStatus: string;
  status: 'READY' | 'PENDING';
  generatedAt: string | null;
  refreshing: boolean;
  lastErrorCode: string | null;
  items: StoredCompanyRecommendationView[];
  /** Null while PENDING. */
  supplyPlan?: SupplyPlanView | null;
}

export interface NeedRecommendationsSummary {
  businessNeedId: string;
  title: string;
  needType: string;
  newCount: number;
  recommendations: StoredRecommendationsView;
}

// ── Business needs ───────────────────────────────────────────────────────────────────────

export const NEED_TYPES = ['BUY', 'SELL'] as const;
export type NeedType = (typeof NEED_TYPES)[number];

export const NEED_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED', 'CLOSED'] as const;
export type NeedStatus = (typeof NEED_STATUSES)[number];

export interface BusinessNeedTrade {
  priceBasis: 'TOTAL' | 'PER_UNIT';
  price?: number | null;
  quantity?: number | null;
  unitId?: string | null;
  location?: string | null;
  requiredFrom?: string | null;
  requiredUntil?: string | null;
  /** Short product specification (max 300). */
  specification?: string | null;
  /** SELL posts only; in the post unit, at most the quantity. */
  minOrderQuantity?: number | null;
  /** Packaging: one post unit contains packContentQuantity of packContentUnitId. */
  packContentQuantity?: number | null;
  packContentUnitId?: string | null;
}
export interface ProductCategory {
  productCategoryId: string;
  parentId: string | null;
  code: string;
  name: string;
  sortOrder: number | null;
  isActive: boolean;
  version: number;
  parentName: string | null;
  parentActive: boolean;
}
export interface ProductCategoryInput {
  code: string;
  name: string;
  parentId: string | null;
  sortOrder: number | null;
  isActive: boolean;
  expectedVersion?: number;
}
export interface ProductCategoryNode {
  productCategoryId: string;
  code: string;
  name: string;
  sortOrder: number | null;
  children: ProductCategoryNode[];
}
export interface ProductCategorySummary {
  id: string;
  code: string;
  name: string;
  parentName: string | null;
}

export interface MeasurementUnit {
  measurementUnitId: string;
  code: string;
  name: string;
  isActive: boolean;
  version: number;
  /** Standard conversion: one unit = factorToBase of the base unit (one level). */
  baseUnitId?: string | null;
  baseUnitName?: string | null;
  factorToBase?: number | null;
  /** Has a standard conversion or is the base of one; packaging cannot be declared for it. */
  isStandard?: boolean;
}

export interface BusinessNeedInput {
  productCategoryId?: string;
  expiresAt?: string | null;
  trade?: BusinessNeedTrade;
  title: string;
  description: string;
  needType: NeedType;
  /** Required explicit associations; both companies must be eligible members. */
  associationScopeTenantIds?: string[];
}

export interface BusinessNeedView {
  productCategory?: ProductCategorySummary | null;
  expiresAt?: string | null;
  trade?: BusinessNeedTrade | null;
  unitName?: string | null;
  packContentUnitName?: string | null;
  businessNeedId: string;
  companyId: string;
  createdByAccountId: string;
  title: string;
  description: string;
  needType: NeedType;
  status: NeedStatus;
  createdAt: string;
  updatedAt: string;
  version: number;
  associationScopeTenantIds: string[];
}

// ── Introductions and connections ────────────────────────────────────────────────────────

export type IntroducerType = 'BUSINESS';
export type IntroductionStatus = 'PROPOSED' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';

export interface IntroductionView {
  fromCompanyName?: string | null;
  toCompanyName?: string | null;
  introductionId: string;
  introducerType: IntroducerType;
  introducerId: string | null;
  fromCompanyId: string;
  toCompanyId: string;
  businessNeedId: string | null;
  message: string | null;
  status: IntroductionStatus;
  createdAt: string;
}

export interface BusinessIntroductionInput {
  tenantId: string;
  fromCompanyId: string;
  toCompanyId: string;
  businessNeedId?: string | null;
  message?: string | null;
}

export const CONNECTION_STATUSES = [
  'PENDING',
  'CONNECTED',
  'DECLINED',
  'BLOCKED',
  'UNAVAILABLE',
  'CLOSED',
  'CANCELLED',
] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

export const CONNECTION_SOURCE_TYPES = [
  'BUSINESS_NEED',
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
  partnerIndustries?: IndustryView[] | null;
  tenantIds?: string[] | null;
  requestMessage?: string | null;
  lastMessageAt?: string | null;
  connectionId: string;
  companyAId: string;
  companyBId: string;
  requestedByCompanyId: string;
  blockedByCompanyId?: string | null;
  companyAName?: string | null;
  companyBName?: string | null;
  status: ConnectionStatus;
  requestedAt: string;
  connectedAt: string | null;
  closedAt: string | null;
  version: number;
}
export interface ConnectionParticipant {
  companyId: string;
  accountId: string;
  displayName: string;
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

export type ConnectionCommand = 'accept' | 'decline' | 'close' | 'block' | 'withdraw' | 'unblock';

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
  senderName?: string | null;
  messageId: string;
  conversationId: string;
  senderAccountId: string;
  senderCompanyId: string;
  messageType: 'TEXT' | 'SYSTEM' | 'FILE';
  content: string | null;
  sentAt: string;
  attachments: AttachmentView[];
  ownReceipt: ReceiptView | null;
  partnerReceipt: ReceiptView | null;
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
  tenantId?: string;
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
  accountName?: string | null;
  companyName?: string | null;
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

// ── Business cards ───────────────────────────────────────────────────────────────────────

/** Returned once at issuance; the QR token is never readable again afterwards. */

// ── Interaction history (own Company, read-only) ─────────────────────────────────────────

export type InteractionKind =
  | 'INTRODUCTION'
  | 'CONNECTION_REQUEST'
  | 'CONNECTION_CONTEXT'
  | 'CONNECTION_TRANSITION'
  | 'MEETING_EVENT';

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

/** Visible post for which this Company was selected by matching. */
export interface RecommendedPostView {
  productCategory?: ProductCategorySummary | null;
  businessNeedId: string;
  companyId: string;
  companyName: string;
  title: string;
  description: string;
  needType: NeedType;
  recommendedAt: string | null;
}

export interface BusinessCardDetails {
  companyId: string;
  companyDisplayName: string;
  representativeName: string | null;
  legalName: string | null;
  taxId: string | null;
  description: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  foundedDate: string | null;
  verified: boolean;
  industries: { industryId: string; name: string }[];
}
export interface PersonalBusinessCardView {
  details: BusinessCardDetails;
  qrData: string;
}
