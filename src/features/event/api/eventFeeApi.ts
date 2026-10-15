import { apiRequest, billingPath } from '@/core/api';
import { createWebStore } from '@/core/storage';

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
  intent: { paymentIntentId: string; status: string };
  payUrl: string | null;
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

function readAttempt(
  accountId: string,
  invoiceId: string,
): { clientRequestId: string; paymentIntentId?: string } | null {
  const value = attempts.get(attemptKey(accountId, invoiceId));
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as { clientRequestId?: unknown; paymentIntentId?: unknown };
    return typeof parsed.clientRequestId === 'string'
      ? {
          clientRequestId: parsed.clientRequestId,
          paymentIntentId:
            typeof parsed.paymentIntentId === 'string' ? parsed.paymentIntentId : undefined,
        }
      : null;
  } catch {
    return null;
  }
}

/** Business Owner side: pay the Billing invoice of a paid-event registration. */
export const eventFeePaymentApi = {
  attempt: readAttempt,
  /** Creates or recovers (same request id) the payment intent; a retry never charges twice. */
  launch: async (accountId: string, companyId: string, invoiceId: string) => {
    const attempt = readAttempt(accountId, invoiceId) ?? { clientRequestId: crypto.randomUUID() };
    const encoded = JSON.stringify(attempt);
    attempts.set(attemptKey(accountId, invoiceId), encoded);
    if (attempts.get(attemptKey(accountId, invoiceId)) !== encoded)
      throw new Error('Không thể lưu yêu cầu thanh toán. Hãy cho phép lưu trữ trên trình duyệt.');
    const result = await apiRequest<EventFeeLaunch>(
      billingPath(`/api/billing/invoices/${e(invoiceId)}/payment-intents`),
      {
        method: 'POST',
        authenticated: true,
        replayOnUnauthorized: false,
        query: companyScope(companyId),
        body: { clientRequestId: attempt.clientRequestId },
      },
    );
    attempts.set(
      attemptKey(accountId, invoiceId),
      JSON.stringify({ ...attempt, paymentIntentId: result.intent.paymentIntentId }),
    );
    return result;
  },
  /** Billing re-reads the gateway, then returns the intent status. */
  check: async (companyId: string, paymentIntentId: string) => {
    await apiRequest(billingPath(`/api/billing/payment-intents/${e(paymentIntentId)}/refresh`), {
      method: 'POST',
      authenticated: true,
      replayOnUnauthorized: false,
      query: companyScope(companyId),
    });
    const status = await apiRequest<{ intent: { status: string } }>(
      billingPath(`/api/billing/payment-intents/${e(paymentIntentId)}`),
      { authenticated: true, query: companyScope(companyId) },
    );
    return status.intent.status;
  },
};
