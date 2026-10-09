import { apiRequest, b2bPath } from '@/core/api';
import type {
  AssociationIntroductionInput,
  B2BPage,
  BusinessCardQrView,
  BusinessCardView,
  BusinessIntroductionInput,
  BusinessNeedInput,
  BusinessNeedView,
  CompanyView,
  ConnectionCommand,
  ConnectionDetailView,
  ConnectionHistoryView,
  ConnectionRequestInput,
  ConnectionView,
  ConversationView,
  CreateMeetingInput,
  IntroductionView,
  InteractionView,
  InvitationView,
  IssuedBusinessCardView,
  MeetingDetailView,
  MeetingHistoryView,
  MeetingView,
  MessageView,
  OutcomeConfirmationView,
  OutcomeResponse,
  OutcomeType,
  OutcomeView,
  ReceiptView,
  SavedObjectType,
  SavedOpportunityView,
  TradeOpportunityInput,
  TradeOpportunityView,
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
    query: PageQuery & { keyword?: string; capabilityKeyword?: string },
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
  opportunities: (
    tenantId: string,
    query: PageQuery & { keyword?: string; sourceType?: string },
    signal?: AbortSignal,
  ) =>
    get<B2BPage<TradeOpportunityView>>(`${tenant(tenantId)}/opportunities`, signal, { ...query }),
  opportunity: (tenantId: string, id: string, signal?: AbortSignal) =>
    get<TradeOpportunityView>(`${tenant(tenantId)}/opportunities/${e(id)}`, signal),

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

  // Opportunity invitations and saved items
  invitations: (companyId: string, query: PageQuery, signal?: AbortSignal) =>
    get<B2BPage<InvitationView>>(`${company(companyId)}/opportunity-invitations`, signal, {
      ...query,
    }),
  respondInvitation: (
    companyId: string,
    invitationId: string,
    accept: boolean,
    signal?: AbortSignal,
  ) =>
    post<InvitationView>(
      `${company(companyId)}/opportunity-invitations/${e(invitationId)}/${accept ? 'accept' : 'decline'}`,
      undefined,
      signal,
    ),
  saved: (companyId: string, query: PageQuery & { objectType?: string }, signal?: AbortSignal) =>
    get<B2BPage<SavedOpportunityView>>(`${company(companyId)}/saved-opportunities`, signal, {
      ...query,
    }),
  save: (companyId: string, objectType: SavedObjectType, objectId: string, signal?: AbortSignal) =>
    post<SavedOpportunityView>(
      `${company(companyId)}/saved-opportunities`,
      { objectType, objectId },
      signal,
    ),
  unsave: (companyId: string, savedId: string, signal?: AbortSignal) =>
    apiRequest<unknown>(b2bPath(`${company(companyId)}/saved-opportunities/${e(savedId)}`), {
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
  connections: (companyId: string, query: PageQuery & { status?: string }, signal?: AbortSignal) =>
    get<B2BPage<ConnectionView>>(`${company(companyId)}/connections`, signal, { ...query }),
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
  cards: (companyId: string, query: PageQuery, signal?: AbortSignal) =>
    get<B2BPage<BusinessCardView>>(`${company(companyId)}/business-cards`, signal, { ...query }),
  issueCard: (
    companyId: string,
    input: { displayName: string; positionTitle?: string | null; expiresAt?: string | null },
    signal?: AbortSignal,
  ) => post<IssuedBusinessCardView>(`${company(companyId)}/business-cards`, input, signal),
  revokeCard: (companyId: string, cardId: string, signal?: AbortSignal) =>
    post<BusinessCardView>(
      `${company(companyId)}/business-cards/${e(cardId)}/revoke`,
      undefined,
      signal,
    ),
  /** QR token goes in the body, never the URL. */
  resolveCard: (qrToken: string, tenantId: string | null, signal?: AbortSignal) =>
    post<BusinessCardQrView>('/api/b2b/business-cards/resolve', { qrToken, tenantId }, signal),
  connectFromCard: (
    companyId: string,
    input: { qrToken: string; tenantId: string; reason?: string | null },
    signal?: AbortSignal,
  ) =>
    post<ConnectionView>(`${company(companyId)}/business-cards/connection-requests`, input, signal),
};

/** ASSOCIATION_ADMIN / CUSTOM staff with B2B_* tenant permissions (live IAM). */
export const b2bAssociationApi = {
  sentInvitations: (
    tenantId: string,
    query: PageQuery & { opportunityId?: string; status?: string },
    signal?: AbortSignal,
  ) =>
    get<B2BPage<InvitationView>>(`${tenant(tenantId)}/opportunities/invitations`, signal, {
      ...query,
    }),
  sentIntroductions: (
    tenantId: string,
    query: PageQuery & { status?: string },
    signal?: AbortSignal,
  ) => get<B2BPage<IntroductionView>>(`${tenant(tenantId)}/introductions`, signal, { ...query }),
  managedOpportunities: (
    tenantId: string,
    query: PageQuery & {
      status?: string;
      sourceType?: string;
      visibility?: string;
      keyword?: string;
    },
    signal?: AbortSignal,
  ) =>
    get<B2BPage<TradeOpportunityView>>(`${tenant(tenantId)}/opportunities/management`, signal, {
      ...query,
    }),
  managedOpportunity: (tenantId: string, id: string, signal?: AbortSignal) =>
    get<TradeOpportunityView>(`${tenant(tenantId)}/opportunities/management/${e(id)}`, signal),
  createOpportunity: (tenantId: string, input: TradeOpportunityInput, signal?: AbortSignal) =>
    post<TradeOpportunityView>(`${tenant(tenantId)}/opportunities`, input, signal),
  updateOpportunity: (
    tenantId: string,
    id: string,
    input: TradeOpportunityInput,
    signal?: AbortSignal,
  ) => put<TradeOpportunityView>(`${tenant(tenantId)}/opportunities/${e(id)}`, input, signal),
  transitionOpportunity: (
    tenantId: string,
    id: string,
    command: 'open' | 'close' | 'cancel',
    signal?: AbortSignal,
  ) =>
    post<TradeOpportunityView>(
      `${tenant(tenantId)}/opportunities/${e(id)}/${command}`,
      undefined,
      signal,
    ),
  invite: (tenantId: string, id: string, companyId: string, signal?: AbortSignal) =>
    post<InvitationView>(
      `${tenant(tenantId)}/opportunities/${e(id)}/invitations`,
      { companyId },
      signal,
    ),
  cancelInvitation: (tenantId: string, id: string, invitationId: string, signal?: AbortSignal) =>
    post<InvitationView>(
      `${tenant(tenantId)}/opportunities/${e(id)}/invitations/${e(invitationId)}/cancel`,
      undefined,
      signal,
    ),
  introduce: (tenantId: string, input: AssociationIntroductionInput, signal?: AbortSignal) =>
    post<IntroductionView>(`${tenant(tenantId)}/introductions`, input, signal),
};
