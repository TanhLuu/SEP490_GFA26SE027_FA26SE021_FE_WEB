import type { PayOsIntentFacts, PayOsInvoiceFacts } from '@/features/payment/model/payOsContracts';
import { apiRequest, billingPath } from '@/core/api';
import { createWebStore } from '@/core/storage';
import {
  PaymentAttemptStore,
  paymentAttemptFinished,
  safePaymentReturnPath,
} from '@/features/payment/model/paymentAttempt';

/** Billing EVENT_FEE charge rule: the association's price for one event (source = the event). */
export interface EventFeeRule {
  chargeRuleId: string;
  tenantId: string;
  sourceRefId: string;
  amount: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

interface BillingPage<T> {
  items: T[];
  total: number;
}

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
const tenantScope = (tenantId: string) => ({ iamScopeType: 'TENANT', iamScopeId: tenantId });
const companyScope = (companyId: string) => ({ iamScopeType: 'COMPANY', iamScopeId: companyId });

/** Association side: the event fee is an EVENT_FEE charge rule in Billing (prices never live in Community). */
export const eventFeeAdminApi = {
  activeRule: async (tenantId: string, eventId: string, signal?: AbortSignal) => {
    const page = await apiRequest<BillingPage<EventFeeRule>>(
      billingPath('/api/billing/charge-rules'),
      {
        authenticated: true,
        signal,
        query: {
          ...tenantScope(tenantId),
          tenantId,
          chargeType: 'EVENT_FEE',
          sourceRefId: eventId,
          status: 'ACTIVE',
        },
      },
    );
    const now = Date.now();
    return (
      page.items.find(
        (rule) =>
          Date.parse(rule.effectiveFrom) <= now &&
          (rule.effectiveTo === null || now < Date.parse(rule.effectiveTo)),
      ) ?? null
    );
  },
  /** A price in effect cannot be edited (financial history): the old rule is closed and a new one starts now. */
  setFee: async (
    tenantId: string,
    eventId: string,
    amount: number,
    current: EventFeeRule | null,
  ) => {
    if (current) {
      await apiRequest(
        billingPath(`/api/billing/charge-rules/${e(current.chargeRuleId)}/deactivate`),
        {
          method: 'POST',
          authenticated: true,
          replayOnUnauthorized: false,
          query: { ...tenantScope(tenantId), tenantId },
        },
      );
    }
    return apiRequest<EventFeeRule>(billingPath('/api/billing/charge-rules'), {
      method: 'POST',
      authenticated: true,
      replayOnUnauthorized: false,
      query: tenantScope(tenantId),
      body: {
        tenantId,
        chargeType: 'EVENT_FEE',
        sourceRefId: eventId,
        amount,
        billingCycle: 'ONE_TIME',
        effectiveFrom: new Date().toISOString(),
      },
    });
  },
};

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
