import type {
  CommunityPage,
  PageQuery,
  VotingDto,
  VotingEligibilityRequest,
  VotingResults,
  VotingSummary,
  VotingParticipant,
  VotingWriteRequest,
} from '../model/contracts';
import { communityRead as read, communityWrite as write, segment as id } from './communityHttp';

/**
 * Voting mutations require Platform VOTING. Historical reads remain available to authorized members.
 * The caller identity never selects a Membership — the
 * service resolves the representing Membership from the authenticated Company.
 */
export const votingApi = {
  list: (
    tenantId: string,
    query: PageQuery & { status?: VotingSummary['status'] },
    signal?: AbortSignal,
  ) => read<CommunityPage<VotingSummary>>(tenantId, '/voting-sessions', signal, query),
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
  /** A reason is required when closing before the closing time; voters are told. */
  close: (tenantId: string, sessionId: string, signal?: AbortSignal, reason?: string) =>
    write<VotingDto>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/close`,
      'POST',
      reason ? { reason } : undefined,
      signal,
    ),
  /** A reason is required once the session is open; voters are told. */
  cancel: (tenantId: string, sessionId: string, signal?: AbortSignal, reason?: string) =>
    write<VotingDto>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/cancel`,
      'POST',
      reason ? { reason } : undefined,
      signal,
    ),
  /** Takes the voter list of a started session now; returns the session unchanged if it is already taken. */
  takeVoterList: (tenantId: string, sessionId: string, signal?: AbortSignal) =>
    write<VotingDto>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/voter-list`,
      'POST',
      undefined,
      signal,
    ),
  results: (tenantId: string, sessionId: string, signal?: AbortSignal) =>
    read<VotingResults>(tenantId, `/voting-sessions/${id(sessionId)}/results`, signal),

  participants: (
    tenantId: string,
    sessionId: string,
    query: PageQuery & { hasVoted?: boolean },
    signal?: AbortSignal,
  ) =>
    read<CommunityPage<VotingParticipant>>(
      tenantId,
      `/voting-sessions/${id(sessionId)}/participants`,
      signal,
      query,
    ),
};
