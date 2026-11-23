import type { PayOsIntentFacts, PayOsInvoiceFacts } from '@/features/platform';
import { apiRequest, billingPath } from '@/core/api';
import { createWebStore } from '@/core/storage';
import {
  PaymentAttemptStore,
  paymentAttemptFinished,
  safePaymentReturnPath,
} from '@/features/platform';

export interface EventFeeLaunch {
  intent: PayOsIntentFacts & {
    paymentIntentId: string;
    clientRequestId?: string;
    status: string;
    providerAmountPaid?: number;
  };
  payUrl: string | null;
}

export interface EventFeeStatus {
  intent: PayOsIntentFacts & { status: string };
  invoice?: PayOsInvoiceFacts & { status: string };
}

const e = encodeURIComponent;
const companyScope = (companyId: string) => ({ iamScopeType: 'COMPANY', iamScopeId: companyId });

// Same reference-only attempt record as the membership payment page (no amounts, URLs or tokens).
const attempts = createWebStore(() => window.localStorage);
const attemptKey = (accountId: string, invoiceId: string) =>
  `bizconnect.payment.${accountId}.${invoiceId}`;

const references = new PaymentAttemptStore(attempts, (key) => key);
function readAttempt(accountId: string, invoiceId: string) {
  return references.current(attemptKey(accountId, invoiceId));
}

/** Business Owner side: pay the Billing invoice of a paid-event registration. */
export const eventFeePaymentApi = {
  attempt: readAttempt,
  /** Creates or recovers (same request id) the payment intent; a retry never charges twice. */
  launch: async (accountId: string, companyId: string, invoiceId: string) => {
    const key = attemptKey(accountId, invoiceId);
    const attempt = references.begin(key);
    const result = await apiRequest<EventFeeLaunch>(
      billingPath(`/api/billing/invoices/${e(invoiceId)}/payment-intents`),
      {
        method: 'POST',
        authenticated: true,
        replayOnUnauthorized: false,
        query: companyScope(companyId),
        body: {
          clientRequestId: attempt.clientRequestId,
          returnOrigin: window.location.origin,
          returnPath:
            safePaymentReturnPath(window.location.pathname + window.location.search) ??
            '/business/community/events',
        },
      },
    );
    references.recordIntent(key, result.intent.paymentIntentId, result.intent.clientRequestId);
    if (paymentAttemptFinished(result.intent)) references.finish(key);
    return result;
  },
  /** Billing re-reads the gateway, then returns the intent status. */
  check: async (
    companyId: string,
    paymentIntentId: string,
    accountId?: string,
    invoiceId?: string,
  ) => {
    await apiRequest(billingPath(`/api/billing/payment-intents/${e(paymentIntentId)}/refresh`), {
      method: 'POST',
      authenticated: true,
      replayOnUnauthorized: false,
      query: companyScope(companyId),
    });
    const status = await apiRequest<EventFeeStatus>(
      billingPath(`/api/billing/payment-intents/${e(paymentIntentId)}`),
      {
        authenticated: true,
        query: companyScope(companyId),
      },
    );
    if (accountId && invoiceId && paymentAttemptFinished(status.intent, status.invoice?.status))
      references.finish(attemptKey(accountId, invoiceId));
    return {
      ...status,
      resolvedStatus: status.invoice?.status === 'VOID' ? 'VOID' : status.intent.status,
    };
  },
};
