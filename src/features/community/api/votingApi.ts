import type {
  CommunityPage,
  PageQuery,
  VoteReceipt,
  VotingDto,
  VotingEligibilityRequest,
  VotingParticipationDto,
  VotingResults,
  VotingSummary,
  VotingWriteRequest,
} from '../model/contracts';
import { communityRead as read, communityWrite as write, segment as id } from './communityHttp';

/**
 * Voting is gated by the Platform VOTING capability: when it is off the service answers 403 for
 * every management and participant call. The caller identity never selects a Membership — the
 * service resolves the representing Membership from the authenticated Company.
 */
export const votingApi = {
  list: (tenantId: string, query: PageQuery, signal?: AbortSignal) =>
    read<CommunityPage<VotingSummary>>(tenantId, '/voting-sessions', signal, query),
  get: (tenantId: string, sessionId: string, signal?: AbortSignal) =>
    read<VotingDto>(tenantId, `/voting-sessions/${id(sessionId)}`, signal),
  create: (tenantId: string, body: VotingWriteRequest, signal?: AbortSignal) =>
    write<VotingDto>(tenantId, '/voting-sessions', 'POST', body, signal),
  update: (tenantId: string, sessionId: string, body: VotingWriteRequest, signal?: AbortSignal) =>
    write<VotingDto>(tenantId, `/voting-sessions/${id(sessionId)}`, 'PUT', body, signal),
  open: (
    tenantId: string,
    sessionId: string,
    eligibility: VotingEligibilityRequest,
    signal?: AbortSignal,
  ) =>
    write<VotingDto>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/open`,
      'POST',
      eligibility,
      signal,
    ),
  close: (tenantId: string, sessionId: string, signal?: AbortSignal) =>
    write<VotingDto>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/close`,
      'POST',
      undefined,
      signal,
    ),
  cancel: (tenantId: string, sessionId: string, signal?: AbortSignal) =>
    write<VotingDto>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/cancel`,
      'POST',
      undefined,
      signal,
    ),
  publishResults: (tenantId: string, sessionId: string, signal?: AbortSignal) =>
    write<VotingDto>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/publish-results`,
      'POST',
      undefined,
      signal,
    ),
  results: (tenantId: string, sessionId: string, signal?: AbortSignal) =>
    read<VotingResults>(tenantId, `/voting-sessions/${id(sessionId)}/results`, signal),

  available: (tenantId: string, query: PageQuery, signal?: AbortSignal) =>
    read<CommunityPage<VotingSummary>>(tenantId, '/voting-sessions/available', signal, query),
  participation: (tenantId: string, sessionId: string, signal?: AbortSignal) =>
    read<VotingParticipationDto>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/participation`,
      signal,
    ),
  cast: (tenantId: string, sessionId: string, votingOptionId: string, signal?: AbortSignal) =>
    write<VoteReceipt>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/votes`,
      'POST',
      { votingOptionId },
      signal,
    ),
  publishedResults: (tenantId: string, sessionId: string, signal?: AbortSignal) =>
    read<VotingResults>(tenantId, `/voting-sessions/${id(sessionId)}/published-results`, signal),
};
