import type { PersonalBusinessCardView } from '../model/contracts';
import { apiRequest, b2bPath } from '@/core/api';
import type {
  B2BPage,
  BusinessCardQrView,
  BusinessIntroductionInput,
  BusinessNeedInput,
  BusinessNeedView,
  CompanyView,
  ConnectionCommand,
  ConnectionParticipant,
  ConnectionDetailView,
  ConnectionHistoryView,
  ConnectionRequestInput,
  ConnectionView,
  ConversationView,
  CreateMeetingInput,
  IntroductionView,
  InteractionView,
  MeetingDetailView,
  MeetingHistoryView,
  MeetingView,
  MessageView,
  OutcomeConfirmationView,
  OutcomeResponse,
  OutcomeType,
  OutcomeView,
  ReceiptView,
  NeedRecommendationsSummary,
  NewRecommendationsCountView,
  RecommendationsView,
  StoredRecommendationsView,
  SavedPostView,
  RecommendedPostView,
  UnreadCountView,
} from '../model/contracts';

type Query = Record<string, string | number | null | undefined>;
const e = encodeURIComponent;

function clean(query?: Query) {
  if (!query) return undefined;
  return Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) => value !== null && value !== undefined && value !== '',
    ),
  ) as Query;
}

const get = <T>(path: `/api/${string}`, signal?: AbortSignal, query?: Query) =>
  apiRequest<T>(b2bPath(path), { authenticated: true, signal, query: clean(query) });

/**
 * B2B commands are not replayed after a session refresh: the Backend does not deduplicate them,
 * so a single explicit retry by the user is safer than an automatic second POST.
 */
const post = <T>(path: `/api/${string}`, body?: unknown, signal?: AbortSignal) =>
  apiRequest<T>(b2bPath(path), {
    method: 'POST',
    authenticated: true,
    body: body ?? {},
    signal,
    replayOnUnauthorized: false,
  });

const put = <T>(path: `/api/${string}`, body: unknown, signal?: AbortSignal) =>
  apiRequest<T>(b2bPath(path), {
    method: 'PUT',
    authenticated: true,
    body,
    signal,
    replayOnUnauthorized: false,
  });

const remove = <T>(path: `/api/${string}`, signal?: AbortSignal) =>
  apiRequest<T>(b2bPath(path), {
    method: 'DELETE',
    authenticated: true,
    signal,
    replayOnUnauthorized: false,
  });

const company = (companyId: string) => `/api/companies/${e(companyId)}/b2b` as const;
const tenant = (tenantId: string) => `/api/tenants/${e(tenantId)}/b2b` as const;

export interface PageQuery {
  page: number;
  pageSize: number;
}

/** BUSINESS_OWNER participant surface. `companyId` is the IAM-resolved Company of the session. */
export const b2bOwnerApi = {
  // Directory and discovery (tenant = one of the Company's own memberships)
  companies: (
    tenantId: string,
    query: PageQuery & { keyword?: string; industryId?: string },
    signal?: AbortSignal,
  ) => get<B2BPage<CompanyView>>(`${tenant(tenantId)}/companies`, signal, { ...query }),
  company: (tenantId: string, companyId: string, signal?: AbortSignal) =>
    get<CompanyView>(`${tenant(tenantId)}/companies/${e(companyId)}`, signal),
  discoverNeeds: (
    tenantId: string,
    query: PageQuery & { keyword?: string; needType?: string },
    signal?: AbortSignal,
  ) => get<B2BPage<BusinessNeedView>>(`${tenant(tenantId)}/needs`, signal, { ...query }),
  discoverNeed: (tenantId: string, needId: string, signal?: AbortSignal) =>
    get<BusinessNeedView>(`${tenant(tenantId)}/needs/${e(needId)}`, signal),
  recommendedPosts: (companyId: string, tenantId: string, query: PageQuery, signal?: AbortSignal) =>
    get<B2BPage<RecommendedPostView>>(`${company(companyId)}/recommended-posts`, signal, {
      tenantId,
      ...query,
    }),
  // Own business needs
  myNeeds: (
    companyId: string,
    query: PageQuery & { status?: string; needType?: string; keyword?: string },
    signal?: AbortSignal,
  ) => get<B2BPage<BusinessNeedView>>(`${company(companyId)}/needs`, signal, { ...query }),
  myNeed: (companyId: string, needId: string, signal?: AbortSignal) =>
    get<BusinessNeedView>(`${company(companyId)}/needs/${e(needId)}`, signal),
  createNeed: (companyId: string, input: BusinessNeedInput, signal?: AbortSignal) =>
    post<BusinessNeedView>(`${company(companyId)}/needs`, input, signal),
  updateNeed: (
    companyId: string,
    needId: string,
    input: BusinessNeedInput & { expectedVersion: number },
    signal?: AbortSignal,
  ) => put<BusinessNeedView>(`${company(companyId)}/needs/${e(needId)}`, input, signal),
  /** Recomputes AI partner suggestions now (the Backend also stores them). */
  recommendForNeed: (companyId: string, needId: string, tenantId: string, signal?: AbortSignal) =>
    post<RecommendationsView>(
      `${company(companyId)}/needs/${e(needId)}/recommendations`,
      { tenantId },
      signal,
    ),
  /** Stored suggestions for a need in one of its association scopes (no AI call). */
  needRecommendations: (
    companyId: string,
    needId: string,
    tenantId: string,
    signal?: AbortSignal,
  ) =>
    get<StoredRecommendationsView>(
      `${company(companyId)}/needs/${e(needId)}/recommendations`,
      signal,
      { tenantId },
    ),
  /** "AI suggestions" overview: the company's active needs in the association with top partners. */
  recommendationOverview: (
    companyId: string,
    tenantId: string,
    query: PageQuery & { perNeed?: number },
    signal?: AbortSignal,
  ) =>
    get<B2BPage<NeedRecommendationsSummary>>(`${company(companyId)}/recommendations`, signal, {
      tenantId,
      ...query,
    }),
  /** In-app notification badge: suggested partners the owner has not seen yet. */
  newRecommendationCount: (companyId: string, tenantId: string, signal?: AbortSignal) =>
    get<NewRecommendationsCountView>(`${company(companyId)}/recommendations/new-count`, signal, {
      tenantId,
    }),
  markRecommendationsSeen: (
    companyId: string,
    needId: string,
    tenantId: string,
    companyIds: string[],
    signal?: AbortSignal,
  ) =>
    post<undefined>(
      `${company(companyId)}/needs/${e(needId)}/recommendations/seen`,
      { tenantId, companyIds },
      signal,
    ),
  dismissRecommendation: (
    companyId: string,
    needId: string,
    partnerId: string,
    signal?: AbortSignal,
  ) =>
    put<undefined>(
      `${company(companyId)}/needs/${e(needId)}/recommendations/${e(partnerId)}/dismissal`,
      {},
      signal,
    ),
  restoreRecommendation: (
    companyId: string,
    needId: string,
    partnerId: string,
    signal?: AbortSignal,
  ) =>
    remove<undefined>(
      `${company(companyId)}/needs/${e(needId)}/recommendations/${e(partnerId)}/dismissal`,
      signal,
    ),
  transitionNeed: (
    companyId: string,
    needId: string,
    command: 'activate' | 'pause' | 'close',
    expectedVersion: number,
    signal?: AbortSignal,
  ) =>
    post<BusinessNeedView>(
      `${company(companyId)}/needs/${e(needId)}/${command}`,
      { expectedVersion },
      signal,
    ),

  saved: (companyId: string, query: PageQuery & { tenantId: string }, signal?: AbortSignal) =>
    get<B2BPage<SavedPostView>>(`${company(companyId)}/saved-posts`, signal, {
      ...query,
    }),
  save: (companyId: string, businessNeedId: string, signal?: AbortSignal) =>
    post<SavedPostView>(`${company(companyId)}/saved-posts`, { businessNeedId }, signal),
  unsave: (companyId: string, savedId: string, signal?: AbortSignal) =>
    apiRequest<unknown>(b2bPath(`${company(companyId)}/saved-posts/${e(savedId)}`), {
      method: 'DELETE',
      authenticated: true,
      signal,
      replayOnUnauthorized: false,
    }),

  // Introductions
  introductions: (
    companyId: string,
    query: PageQuery & { status?: string },
    signal?: AbortSignal,
  ) => get<B2BPage<IntroductionView>>(`${company(companyId)}/introductions`, signal, { ...query }),
  sendIntroduction: (companyId: string, input: BusinessIntroductionInput, signal?: AbortSignal) =>
    post<IntroductionView>(`${company(companyId)}/introductions`, input, signal),
  respondIntroduction: (companyId: string, id: string, accept: boolean, signal?: AbortSignal) =>
    post<IntroductionView>(
      `${company(companyId)}/introductions/${e(id)}/${accept ? 'accept' : 'decline'}`,
      undefined,
      signal,
    ),

  // Connections
  connections: (
    companyId: string,
    query: PageQuery & { status?: string; direction?: string },
    signal?: AbortSignal,
  ) => get<B2BPage<ConnectionView>>(`${company(companyId)}/connections`, signal, { ...query }),
  connection: (companyId: string, id: string, signal?: AbortSignal) =>
    get<ConnectionDetailView>(`${company(companyId)}/connections/${e(id)}`, signal, {
      contextPage: 1,
      contextPageSize: 20,
    }),
  connectionHistory: (companyId: string, id: string, signal?: AbortSignal) =>
    get<B2BPage<ConnectionHistoryView>>(
      `${company(companyId)}/connections/${e(id)}/history`,
      signal,
      {
        page: 1,
        pageSize: 50,
      },
    ),
  requestConnection: (companyId: string, input: ConnectionRequestInput, signal?: AbortSignal) =>
    post<ConnectionView>(`${company(companyId)}/connections`, input, signal),
  connectionParticipants: (companyId: string, connectionId: string, signal?: AbortSignal) =>
    get<ConnectionParticipant[]>(
      `${company(companyId)}/connections/${e(connectionId)}/participants`,
      signal,
    ),
  transitionConnection: (
    companyId: string,
    id: string,
    command: ConnectionCommand,
    expectedVersion: number,
    reason?: string | null,
    signal?: AbortSignal,
  ) =>
    post<ConnectionView>(
      `${company(companyId)}/connections/${e(id)}/${command}`,
      { expectedVersion, reason: reason || null },
      signal,
    ),

  // Private conversation (participants only)
  conversation: (companyId: string, connectionId: string, signal?: AbortSignal) =>
    get<ConversationView>(
      `${company(companyId)}/connections/${e(connectionId)}/conversation`,
      signal,
    ),
  openConversation: (companyId: string, connectionId: string, signal?: AbortSignal) =>
    post<ConversationView>(
      `${company(companyId)}/connections/${e(connectionId)}/conversation`,
      undefined,
      signal,
    ),
  messages: (companyId: string, conversationId: string, query: PageQuery, signal?: AbortSignal) =>
    get<B2BPage<MessageView>>(
      `${company(companyId)}/conversations/${e(conversationId)}/messages`,
      signal,
      { ...query },
    ),
  sendMessage: (companyId: string, conversationId: string, content: string, signal?: AbortSignal) =>
    post<MessageView>(
      `${company(companyId)}/conversations/${e(conversationId)}/messages`,
      { messageType: 'TEXT', content },
      signal,
    ),
  markMessage: (
    companyId: string,
    conversationId: string,
    messageId: string,
    receipt: 'delivered' | 'read',
    signal?: AbortSignal,
  ) =>
    post<ReceiptView>(
      `${company(companyId)}/conversations/${e(conversationId)}/messages/${e(messageId)}/${receipt}`,
      undefined,
      signal,
    ),
  unreadCount: (companyId: string, signal?: AbortSignal) =>
    get<UnreadCountView>(`${company(companyId)}/messages/unread-count`, signal),

  // Meetings
  meetings: (companyId: string, query: PageQuery & { status?: string }, signal?: AbortSignal) =>
    get<B2BPage<MeetingView>>(`${company(companyId)}/meetings`, signal, { ...query }),
  meeting: (companyId: string, meetingId: string, signal?: AbortSignal) =>
    get<MeetingDetailView>(`${company(companyId)}/meetings/${e(meetingId)}`, signal),
  meetingHistory: (companyId: string, meetingId: string, signal?: AbortSignal) =>
    get<B2BPage<MeetingHistoryView>>(
      `${company(companyId)}/meetings/${e(meetingId)}/history`,
      signal,
      {
        page: 1,
        pageSize: 50,
      },
    ),
  createMeeting: (
    companyId: string,
    connectionId: string,
    input: CreateMeetingInput,
    signal?: AbortSignal,
  ) =>
    post<MeetingView>(
      `${company(companyId)}/connections/${e(connectionId)}/meetings`,
      input,
      signal,
    ),
  respondMeeting: (companyId: string, meetingId: string, accept: boolean, signal?: AbortSignal) =>
    post<MeetingView>(
      `${company(companyId)}/meetings/${e(meetingId)}/${accept ? 'accept' : 'decline'}`,
      undefined,
      signal,
    ),
  rescheduleMeeting: (
    companyId: string,
    meetingId: string,
    input: { expectedVersion: number; startsAt: string; endsAt: string },
    signal?: AbortSignal,
  ) =>
    post<MeetingView>(`${company(companyId)}/meetings/${e(meetingId)}/reschedule`, input, signal),
  endMeeting: (
    companyId: string,
    meetingId: string,
    command: 'cancel' | 'complete',
    expectedVersion: number,
    signal?: AbortSignal,
  ) =>
    post<MeetingView>(
      `${company(companyId)}/meetings/${e(meetingId)}/${command}`,
      { expectedVersion },
      signal,
    ),

  // Outcomes
  outcomes: (companyId: string, connectionId: string, signal?: AbortSignal) =>
    get<B2BPage<OutcomeView>>(
      `${company(companyId)}/connections/${e(connectionId)}/outcomes`,
      signal,
      {
        page: 1,
        pageSize: 50,
      },
    ),
  reportOutcome: (
    companyId: string,
    connectionId: string,
    input: { outcomeType: OutcomeType; summary?: string | null },
    signal?: AbortSignal,
  ) =>
    post<OutcomeView>(
      `${company(companyId)}/connections/${e(connectionId)}/outcomes`,
      input,
      signal,
    ),
  respondOutcome: (
    companyId: string,
    outcomeId: string,
    input: { status: OutcomeResponse; comment?: string | null },
    signal?: AbortSignal,
  ) =>
    post<OutcomeConfirmationView>(
      `${company(companyId)}/outcomes/${e(outcomeId)}/responses`,
      input,
      signal,
    ),

  // Interaction history (own Company, read-only)
  interactions: (companyId: string, query: PageQuery, signal?: AbortSignal) =>
    get<B2BPage<InteractionView>>(`${company(companyId)}/interactions`, signal, { ...query }),

  // Business cards
  personalCard: (companyId: string, signal?: AbortSignal) =>
    post<PersonalBusinessCardView>(
      `${company(companyId)}/business-cards/personal`,
      undefined,
      signal,
    ),
  rotatePersonalCard: (companyId: string, signal?: AbortSignal) =>
    post<PersonalBusinessCardView>(
      `${company(companyId)}/business-cards/personal/rotate`,
      undefined,
      signal,
    ),
  /** QR token goes in the body, never the URL. */
  resolveCard: (qrToken: string, signal?: AbortSignal) =>
    post<BusinessCardQrView>('/api/b2b/business-cards/resolve', { qrToken }, signal),
  connectFromCard: (
    companyId: string,
    input: { qrToken: string; tenantId: string; reason?: string | null },
    signal?: AbortSignal,
  ) =>
    post<ConnectionView>(`${company(companyId)}/business-cards/connection-requests`, input, signal),
};

/** ASSOCIATION_ADMIN / CUSTOM staff with B2B_* tenant permissions (live IAM). */
