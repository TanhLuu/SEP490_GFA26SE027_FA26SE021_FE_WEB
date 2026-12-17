import { communityRead as read, communityWrite as write, segment as id } from './communityHttp';
import type { CommunityPage, PageQuery } from '../model/contracts';
import type {
  CheckInReceipt,
  EventCommand,
  EventConfiguration,
  EventDto,
  EventFeePayment,
  EventFeeRefundHistoryEntry,
  EventFeeRefundRevokeRequest,
  EventRegistrationDto,
  EventSummary,
  RegistrationCheckInDto,
  RegistrationStatus,
  VenueCodeDto,
} from '../model/eventContracts';

export const eventApi = {
  list: (
    tenantId: string,
    query: PageQuery & { status?: EventSummary['status']; upcoming?: boolean },
    signal?: AbortSignal,
  ) => read<CommunityPage<EventSummary>>(tenantId, '/events', signal, query),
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
    reason?: string,
  ) =>
    write<EventDto>(
      tenantId,
      `/events/${id(eventId)}/${command}`,
      'POST',
      reason ? { version, reason } : { version },
      signal,
    ),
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
  /** Cancelled paid event: registrations whose fee was collected, with the refund recorded for each. */
  feeRefunds: (tenantId: string, eventId: string, query: PageQuery, signal?: AbortSignal) =>
    read<CommunityPage<EventRegistrationDto>>(
      tenantId,
      `/events/${id(eventId)}/fee-refunds`,
      signal,
      query,
    ),
  /** Every refund statement of one registration, newest first (withdrawn ones with their reason). */
  refundHistory: (
    tenantId: string,
    eventId: string,
    registrationId: string,
    signal?: AbortSignal,
  ) =>
    read<EventFeeRefundHistoryEntry[]>(
      tenantId,
      `/events/${id(eventId)}/registrations/${id(registrationId)}/refund-history`,
      signal,
    ),
  /** Association Admin: the fee of this cancelled event was paid back outside BizConnect. */
  recordRefund: (
    tenantId: string,
    eventId: string,
    registrationId: string,
    body: { refundedOn: string; note: string | null },
    signal?: AbortSignal,
  ) =>
    write<EventFeePayment>(
      tenantId,
      `/events/${id(eventId)}/registrations/${id(registrationId)}/refund`,
      'POST',
      body,
      signal,
    ),
  /** Association Admin: withdraws a refund statement recorded by mistake (kept as history). */
  revokeRefund: (
    tenantId: string,
    eventId: string,
    registrationId: string,
    body: EventFeeRefundRevokeRequest,
    signal?: AbortSignal,
  ) =>
    write<EventFeePayment>(
      tenantId,
      `/events/${id(eventId)}/registrations/${id(registrationId)}/refund/revoke`,
      'POST',
      body,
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
  /** Staff manual check-in (COMMUNITY_EVENT_CHECKIN). */
  manual: (tenantId: string, eventId: string, registrationId: string, signal?: AbortSignal) =>
    write<CheckInReceipt>(
      tenantId,
      `/events/${id(eventId)}/registrations/${id(registrationId)}/check-in/manual`,
      'POST',
      undefined,
      signal,
    ),
  revokeManual: (
    tenantId: string,
    eventId: string,
    registrationId: string,
    attendanceId: string,
    reason: string,
    signal: AbortSignal,
  ) =>
    write<unknown>(
      tenantId,
      `/events/${id(eventId)}/registrations/${id(registrationId)}/check-in/manual/${id(attendanceId)}/revoke`,
      'POST',
      { reason },
      signal,
    ),
  /** Staff display: the current rotating venue QR (COMMUNITY_EVENT_CHECKIN); re-read every window. */
  venueCode: (tenantId: string, eventId: string, signal?: AbortSignal) =>
    read<VenueCodeDto>(tenantId, `/events/${id(eventId)}/check-in/venue-code`, signal),
};
