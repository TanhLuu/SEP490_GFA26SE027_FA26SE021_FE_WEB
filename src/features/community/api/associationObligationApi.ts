import { apiRequest, communityEventAdminPath } from '@/core/api';
import type { EventStatus } from '../model/eventContracts';

/** A collected fee of a cancelled event the association has not recorded as returned. */
export interface RefundObligation {
  registrationId: string;
  companyId: string;
  companyName: string | null;
  invoiceNumber: string;
  paidAmount: number;
}

/** A paid event of a suspended association that still owes something to the companies that paid. */
export interface EventObligation {
  eventId: string;
  title: string;
  status: EventStatus;
  startsAt: string;
  endsAt: string;
  version: number;
  awaitingOutcome: boolean;
  /** Someone checked in after it started, so it can no longer be cancelled. */
  alreadyHeld: boolean;
  paidRegistrations: number;
  missingRefunds: RefundObligation[];
}

const segment = encodeURIComponent;

/** Super Admin acts for a suspended association that does not settle its paid events. */
export const associationObligationApi = {
  list: (tenantId: string, signal?: AbortSignal) =>
    apiRequest<EventObligation[]>(communityEventAdminPath(tenantId, '/event-obligations'), {
      authenticated: true,
      signal,
    }),
  cancelEvent: (
    tenantId: string,
    eventId: string,
    body: { version: number; reason: string },
    signal?: AbortSignal,
  ) =>
    apiRequest<unknown>(
      communityEventAdminPath(tenantId, `/event-obligations/${segment(eventId)}/cancel`),
      { method: 'POST', authenticated: true, body, signal },
    ),
  /** Records a transfer made outside BizConnect; no money is moved. */
  recordRefund: (
    tenantId: string,
    eventId: string,
    registrationId: string,
    body: { refundedOn: string; reference: string; reason: string },
    signal?: AbortSignal,
  ) =>
    apiRequest<unknown>(
      communityEventAdminPath(
        tenantId,
        `/event-obligations/${segment(eventId)}/registrations/${segment(registrationId)}/refund`,
      ),
      { method: 'POST', authenticated: true, body, signal },
    ),
};
