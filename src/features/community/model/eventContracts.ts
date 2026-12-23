/**
 * Event, registration, check-in DTOs (community-event-service, camelCase JSON).
 * Event lifecycle and payment truth stay in the Backend: registrations only report the state
 * Community recorded (Billing confirms paid registrations asynchronously).
 */

export const EVENT_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'OPEN',
  'CLOSED',
  'CANCELLING',
  'CANCELLED',
  'COMPLETED',
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export type EventVisibility = 'MEMBERS_ONLY' | 'PUBLIC';

/** `Event.Transition` operations, exposed as `POST events/{id}/{command}` with `{ version }`. */
export type EventCommand = 'publish' | 'close' | 'cancel' | 'confirm-held';

export const REGISTRATION_STATUSES = [
  'CONFIRMED',
  'PENDING_PAYMENT',
  'WAITLISTED',
  'CANCELLED',
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

interface EventScheduleInput {
  title: string;
  startsAt: string;
  endsAt: string;
  sortOrder: number;
  description?: string | null;
}

export type EventFormat = 'OFFLINE' | 'ONLINE';

/** `EventConfiguration`: create body and `configuration` of an update. */
export interface EventConfiguration {
  eventFormat: EventFormat;
  title: string;
  startsAt: string;
  endsAt: string;
  visibility: EventVisibility;
  paymentRequired: boolean;
  feeAmount: number | null;
  capacity?: number | null;
  registrationOpensAt?: string | null;
  registrationClosesAt?: string | null;
  description?: string | null;
  venueName?: string | null;
  addressText?: string | null;
  onlineUrl?: string | null;
  schedule?: EventScheduleInput[];
}

export interface EventScheduleDto {
  scheduleItemId: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  sortOrder: number;
}

export interface EventDto {
  eventFormat?: EventFormat;
  /** Detail reads include counts; lifecycle command responses may omit them. */
  registeredCount?: number | null;
  pendingPaymentCount?: number | null;
  waitlistedCount?: number | null;
  /** Check-ins recorded; once anyone has checked in after the start the event can no longer be cancelled. */
  attendedCount?: number | null;
  eventId: string;
  tenantId: string;
  title: string;
  description: string | null;
  visibility: EventVisibility;
  status: EventStatus;
  venueName: string | null;
  addressText: string | null;
  onlineUrl: string | null;
  capacity: number | null;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  startsAt: string;
  endsAt: string;
  paymentRequired: boolean;
  feeAmount: number | null;
  createdByAccountId: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  schedule: EventScheduleDto[];
  /** Why the event was cancelled after publishing. */
  cancellationReason?: string | null;
  /** A paid event that ended while the association was suspended: held or not is still to be confirmed. */
  awaitingOutcome?: boolean;
}

export interface EventSummary {
  /** See `EventDto.awaitingOutcome`. */
  awaitingOutcome?: boolean;
  eventFormat?: EventFormat;
  capacity?: number | null;
  registeredCount?: number;
  /** Registrations waiting for a seat (association views). */
  waitlistedCount?: number;
  venueName?: string | null;
  addressText?: string | null;
  registrationStatus?: RegistrationStatus | null;
  eventId: string;
  title: string;
  visibility: EventVisibility;
  status: EventStatus;
  startsAt: string;
  endsAt: string;
  paymentRequired: boolean;
  feeAmount: number | null;
}

export interface EventRegistrationDto {
  registrationId: string;
  eventId: string;
  companyName?: string | null;
  accountName?: string | null;
  accountId: string;
  companyId: string;
  membershipId: string | null;
  status: RegistrationStatus;
  registeredAt: string;
  cancelledAt: string | null;
  holdExpiresAt?: string | null;
  billingInvoiceId: string | null;
  version: number;
  /** Fee-refund list of a cancelled paid event: what Billing collected and the refund the AA recorded. */
  payment?: EventFeePayment | null;
}

/** The association's statement that it paid the fee back outside BizConnect (no money is moved). */
interface EventFeeRefundInfo {
  eventFeeRefundId: string;
  amount: number;
  /** yyyy-MM-dd */
  refundedOn: string;
  note: string | null;
  confirmedBy: string;
  confirmedAt: string;
}

export interface EventFeeRefundRevokeRequest {
  eventFeeRefundId: string;
  reason: string;
}

export interface EventFeePayment {
  registrationId: string;
  invoiceId: string;
  invoiceNumber: string;
  status: string;
  paidAmount: number;
  refund: EventFeeRefundInfo | null;
}

/** One refund statement of a registration; a withdrawn one keeps who withdrew it, when and why. */
export interface EventFeeRefundHistoryEntry {
  eventFeeRefundId: string;
  amount: number;
  /** yyyy-MM-dd */
  refundedOn: string;
  note: string | null;
  status: 'CONFIRMED' | 'REVOKED';
  confirmedBy: string;
  confirmedAt: string;
  revokedBy: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
}

// ── Check-in / attendance ────────────────────────────────────────────────────────────────

export interface CheckInReceipt {
  accepted: boolean;
  checkedInAt: string;
  duplicate: boolean;
}

/** Rotating event venue QR shown by staff; participants scan it to check in their own registration. */
export interface VenueCodeDto {
  code: string;
  expiresAt: string;
  refreshAfterSeconds: number;
}

export interface RegistrationCheckInDto {
  registrationId: string;
  companyName?: string | null;
  accountName?: string | null;
  accountId: string;
  companyId: string;
  registrationStatus: RegistrationStatus;
  checkedIn: boolean;
  attendanceId?: string | null;
  revocations?: { checkedInAt: string; revokedAt: string; reason: string }[] | null;
  checkedInAt: string | null;
  method: string | null;
}
