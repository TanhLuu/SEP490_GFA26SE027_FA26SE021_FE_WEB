import { apiRequest, billingPath, iamPath, type HttpMethod, type RequestContext } from '@/core/api';
import type { Row } from '@/shared/types/records';
import { billingScope } from './paymentExperience';

const BILLING = '/billing-payment/api/billing';
const id = encodeURIComponent;
/** Billing reads are scoped by query (iamScopeType / iamScopeId, sometimes tenantId). */
export type BillingQuery = Record<string, string | number | null | undefined>;

const get = <T>(path: string, query?: BillingQuery, signal?: AbortSignal) =>
  apiRequest<T>(path, { authenticated: true, query, signal });
const send = <T = unknown>(
  path: string,
  method: HttpMethod,
  body: unknown,
  query?: BillingQuery,
  context: RequestContext = {},
) => apiRequest<T>(path, { method, body, query, authenticated: true, ...context });

/** Invoices of one payer or payee scope (a company, an association or the platform). */
export const invoiceApi = {
  list: (scope: 'COMPANY' | 'TENANT', scopeId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<Row>(`${BILLING}/invoices`, { ...billingScope(scope, scopeId), ...query }, signal),
  /** The full query is chosen by the caller (TENANT selector or PLATFORM finance filters). */
  search: (query: BillingQuery, signal?: AbortSignal) =>
    get<Row>(`${BILLING}/invoices`, query, signal),
  overview: <T>(query: BillingQuery, signal?: AbortSignal) =>
    get<T>(`${BILLING}/invoices/overview`, query, signal),
  get: (scope: 'COMPANY' | 'TENANT', scopeId: string, invoiceId: string, signal?: AbortSignal) =>
    get<{ invoice: Row }>(
      `${BILLING}/invoices/${id(invoiceId)}`,
      billingScope(scope, scopeId),
      signal,
    ),
  detail: (invoiceId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<Row>(`${BILLING}/invoices/${id(invoiceId)}`, query, signal),
  checkoutSummary: (
    scope: 'COMPANY' | 'TENANT',
    scopeId: string,
    invoiceId: string,
    signal?: AbortSignal,
  ) =>
    get<Row>(
      `${BILLING}/invoices/${id(invoiceId)}/checkout-summary`,
      billingScope(scope, scopeId),
      signal,
    ),
  paymentAttempts: <T>(invoiceId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<T>(`${BILLING}/invoices/${id(invoiceId)}/payment-attempts`, query, signal),
  /** Receipt issued automatically for the verified payment; 404 RECEIPT_NOT_FOUND until it is issued. */
  receipt: <T>(invoiceId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<T>(`${BILLING}/invoices/${id(invoiceId)}/receipt`, query, signal),
  /** issue / void by the payee; never inferred from the provider. */
  act: (
    invoiceId: string,
    action: 'issue' | 'void',
    version: number,
    query: BillingQuery,
    context?: RequestContext,
  ) => send(`${BILLING}/invoices/${id(invoiceId)}/${action}`, 'POST', { version }, query, context),
};

export const paymentIntentApi = {
  get: <T>(intentId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<T>(`${BILLING}/payment-intents/${id(intentId)}`, query, signal),
  /** Asks Billing to re-read the provider; the verified state is read afterwards. */
  refresh: (intentId: string, query: BillingQuery, context?: RequestContext) =>
    send(`${BILLING}/payment-intents/${id(intentId)}/refresh`, 'POST', undefined, query, context),
};

const payoutPath = (admin: boolean) =>
  billingPath(`${admin ? '/api/admin/billing' : '/api/billing'}/payout-account`);
export const payoutAccountApi = {
  getPayoutAccount: <T>(admin: boolean, query: BillingQuery, signal?: AbortSignal) =>
    get<T>(payoutPath(admin), query, signal),
  savePayoutAccount: (
    admin: boolean,
    query: BillingQuery,
    body: unknown,
    context?: RequestContext,
  ) => send(payoutPath(admin), 'PUT', body, query, context),
  deactivatePayoutAccount: (query: BillingQuery, body: unknown, context?: RequestContext) =>
    send(payoutPath(false) + '/deactivate', 'POST', body, query, context),
  /** Takes back the association's request still waiting for a Super Admin. */
  withdrawPayoutRequest: (query: BillingQuery, body: unknown, context?: RequestContext) =>
    send(payoutPath(false) + '/withdraw', 'POST', body, query, context),
  /** Super Admin: association account requests, of every association or one. */
  payoutRequests: <T>(query: { tenantId?: string; status?: string }, signal?: AbortSignal) =>
    get<T>(
      billingPath('/api/admin/billing/payout-account-requests'),
      { iamScopeType: 'PLATFORM', ...query },
      signal,
    ),
  reviewPayoutRequest: (
    id: string,
    decision: 'approve' | 'reject',
    body: { expectedVersion: string | null; reason?: string },
    context?: RequestContext,
  ) =>
    send(
      billingPath(
        `/api/admin/billing/payout-account-requests/${encodeURIComponent(id)}/${decision}`,
      ),
      'POST',
      body,
      { iamScopeType: 'PLATFORM' },
      context,
    ),
  /** Super Admin: stop an association's approved account from receiving money (no reason), or let it receive again. */
  lockPayoutAccount: (
    id: string,
    lock: boolean,
    expectedVersion: string | null,
    context?: RequestContext,
  ) =>
    send(
      billingPath(
        `/api/admin/billing/payout-account-requests/${encodeURIComponent(id)}/${lock ? 'lock' : 'unlock'}`,
      ),
      'POST',
      { expectedVersion },
      { iamScopeType: 'PLATFORM' },
      context,
    ),
  availability: <T>(signal?: AbortSignal) =>
    apiRequest<T>(payoutPath(false) + '/availability', { signal }),
};
/**
 * IAM re-authentication before a receiving account is saved: the password, plus the authenticator code
 * when MFA is on. The returned proof lives 5 minutes and only opens `payout-account`.
 */
export const stepUpApi = {
  mfaEnabled: (signal?: AbortSignal) =>
    apiRequest<{ enabled: boolean }>(iamPath('/api/accounts/me/mfa'), {
      authenticated: true,
      signal,
    }).then((status) => status.enabled),
  payoutAccount: (currentPassword: string, code: string, context?: RequestContext) =>
    apiRequest<{ token: string; expiresAt: string }>(iamPath('/api/accounts/me/step-up'), {
      method: 'POST',
      authenticated: true,
      body: { purpose: 'payout-account', currentPassword, code: code || null },
      ...context,
    }),
};
const FINANCE = billingPath('/api/admin/billing/finance/invoices');

/** Super Admin finance views (PLATFORM scope). */
export const financeApi = {
  associationRevenue: (query: BillingQuery, signal?: AbortSignal) =>
    get<Row>(billingPath('/api/admin/billing/association-revenue'), query, signal),
  invoices: <T>(query: BillingQuery, signal?: AbortSignal) => get<T>(FINANCE, query, signal),
  invoice: <T>(invoiceId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<T>(`${FINANCE}/${id(invoiceId)}`, query, signal),
};
