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
  'CANCELLED',
  'COMPLETED',
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_VISIBILITIES = ['MEMBERS_ONLY', 'PUBLIC'] as const;
export type EventVisibility = (typeof EVENT_VISIBILITIES)[number];

/** `Event.Transition` operations, exposed as `POST events/{id}/{command}` with `{ version }`. */
export type EventCommand = 'publish' | 'open' | 'close' | 'cancel' | 'complete';

export const REGISTRATION_STATUSES = [
  'CONFIRMED',
  'PENDING_PAYMENT',
  'WAITLISTED',
  'CANCELLED',
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export interface EventScheduleInput {
  title: string;
  startsAt: string;
  endsAt: string;
  sortOrder: number;
  description?: string | null;
}

/** `EventConfiguration`: create body and `configuration` of an update. */
export interface EventConfiguration {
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
  /** Detail reads include counts; lifecycle command responses may omit them. */
  registeredCount?: number | null;
  pendingPaymentCount?: number | null;
  waitlistedCount?: number | null;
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
}

export interface EventSummary {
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
export interface EventFeeRefundInfo {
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
  checkedInAt: string | null;
  method: string | null;
}
