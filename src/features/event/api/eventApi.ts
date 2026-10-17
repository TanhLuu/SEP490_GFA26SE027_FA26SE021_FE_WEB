import {
  communityRead as read,
  communityWrite as write,
  segment as id,
} from '@/features/community/api/communityHttp';
import type { CommunityPage, PageQuery } from '@/features/community/model/contracts';
import type {
  AttendanceDto,
  CheckInReceipt,
  EventCommand,
  EventConfiguration,
  EventDto,
  EventPlanningRequest,
  EventPlanProposal,
  EventRegistrationDto,
  EventSummary,
  RegistrationCheckInDto,
  RegistrationStatus,
  TokenReceipt,
  VenueCodeDto,
} from '../model/contracts';

export interface EventQuotaUsage {
  tenantId: string;
  code: 'EVENTS_PER_MONTH';
  usageValue: number;
  limitValue: number | null;
  periodStart: string;
  periodEnd: string;
}
export const eventApi = {
  quotaUsage: (tenantId: string, signal?: AbortSignal) =>
    read<EventQuotaUsage>(tenantId, '/events/quota-usage', signal),
  list: (tenantId: string, query: PageQuery, signal?: AbortSignal) =>
    read<CommunityPage<EventSummary>>(tenantId, '/events', signal, query),
  get: (tenantId: string, eventId: string, signal?: AbortSignal) =>
    read<EventDto>(tenantId, `/events/${id(eventId)}`, signal),
  create: (tenantId: string, body: EventConfiguration, signal?: AbortSignal) =>
    write<EventDto>(tenantId, '/events', 'POST', body, signal),
  update: (
    tenantId: string,
    eventId: string,
    version: number,
    configuration: EventConfiguration,
    signal?: AbortSignal,
  ) =>
    write<EventDto>(tenantId, `/events/${id(eventId)}`, 'PUT', { version, configuration }, signal),
  transition: (
    tenantId: string,
    eventId: string,
    command: EventCommand,
    version: number,
    signal?: AbortSignal,
  ) => write<EventDto>(tenantId, `/events/${id(eventId)}/${command}`, 'POST', { version }, signal),
  registrations: (
    tenantId: string,
    eventId: string,
    query: PageQuery & { status?: RegistrationStatus },
    signal?: AbortSignal,
  ) =>
    read<CommunityPage<EventRegistrationDto>>(
      tenantId,
      `/events/${id(eventId)}/registrations`,
      signal,
      query,
    ),

  // Participant surface (BUSINESS_OWNER with an IAM-confirmed Company).
  available: (
    tenantId: string,
    query: PageQuery & { view?: 'upcoming' | 'registered' | 'past' },
    signal?: AbortSignal,
  ) => read<CommunityPage<EventSummary>>(tenantId, '/events/available', signal, query),
  register: (tenantId: string, eventId: string, signal?: AbortSignal) =>
    write<EventRegistrationDto>(
      tenantId,
      `/events/${id(eventId)}/registrations`,
      'POST',
      undefined,
      signal,
    ),
  myRegistration: (tenantId: string, eventId: string, signal?: AbortSignal) =>
    read<EventRegistrationDto>(tenantId, `/events/${id(eventId)}/registrations/me`, signal),
  cancelMyRegistration: (
    tenantId: string,
    eventId: string,
    version: number,
    signal?: AbortSignal,
  ) =>
    write<EventRegistrationDto>(
      tenantId,
      `/events/${id(eventId)}/registrations/me/cancel`,
      'POST',
      { version },
      signal,
    ),
};

export const checkInApi = {
  /** Staff: registrations with their check-in state (COMMUNITY_EVENT_ATTENDANCE_READ). */
  registrations: (
    tenantId: string,
    eventId: string,
    query: PageQuery & { status?: RegistrationStatus; checkedIn?: boolean },
    signal?: AbortSignal,
  ) =>
    read<CommunityPage<RegistrationCheckInDto>>(
      tenantId,
      `/events/${id(eventId)}/attendance/registrations`,
      signal,
      query,
    ),
  attendance: (tenantId: string, eventId: string, query: PageQuery, signal?: AbortSignal) =>
    read<CommunityPage<AttendanceDto>>(
      tenantId,
      `/events/${id(eventId)}/attendance`,
      signal,
      query,
    ),
  /** Staff manual check-in (COMMUNITY_EVENT_CHECKIN). */
  manual: (tenantId: string, eventId: string, registrationId: string, signal?: AbortSignal) =>
    write<CheckInReceipt>(
      tenantId,
      `/events/${id(eventId)}/registrations/${id(registrationId)}/check-in/manual`,
      'POST',
      undefined,
      signal,
    ),
  /** Staff display: the current rotating venue QR (COMMUNITY_EVENT_CHECKIN); re-read every window. */
  venueCode: (tenantId: string, eventId: string, signal?: AbortSignal) =>
    read<VenueCodeDto>(tenantId, `/events/${id(eventId)}/check-in/venue-code`, signal),
  /** Staff check-in from a scanned/pasted attendee QR secret (COMMUNITY_EVENT_CHECKIN). */
  qr: (tenantId: string, eventId: string, token: string, signal?: AbortSignal) =>
    write<CheckInReceipt>(
      tenantId,
      `/events/${id(eventId)}/check-in/qr`,
      'POST',
      { token },
      signal,
    ),

  /** Participant: issue (rotate) the QR secret of the caller's own eligible registration. */
  issueMine: (tenantId: string, eventId: string, signal?: AbortSignal) =>
    write<TokenReceipt>(
      tenantId,
      `/events/${id(eventId)}/registrations/me/checkin-token`,
      'POST',
      undefined,
      signal,
    ),
  /** Participant: own attendance record, or null when not checked in yet. */
  myAttendance: (tenantId: string, eventId: string, signal?: AbortSignal) =>
    read<AttendanceDto | null>(
      tenantId,
      `/events/${id(eventId)}/registrations/me/attendance`,
      signal,
    ),
};

export const eventPlanningApi = {
  propose: (tenantId: string, body: EventPlanningRequest, signal?: AbortSignal) =>
    write<EventPlanProposal>(tenantId, '/event-planning/proposals', 'POST', body, signal),
  /** The only step that persists anything: creates a DRAFT event from the human-reviewed fields. */
  confirm: (tenantId: string, event: EventConfiguration, signal?: AbortSignal) =>
    write<EventDto>(tenantId, '/event-planning/confirm', 'POST', { event }, signal),
};
