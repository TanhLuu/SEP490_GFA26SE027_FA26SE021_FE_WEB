import { apiRequest, billingPath, type HttpMethod, type RequestContext } from '@/core/api';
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
  transactions: (invoiceId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<Row>(`${BILLING}/invoices/${id(invoiceId)}/transactions`, query, signal),
  receipts: (invoiceId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<Row[]>(`${BILLING}/invoices/${id(invoiceId)}/receipts`, query, signal),
  receipt: (receiptId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<Row>(`${BILLING}/receipts/${id(receiptId)}`, query, signal),
  paymentAttempts: <T>(invoiceId: string, query: BillingQuery, signal?: AbortSignal) =>
    get<T>(`${BILLING}/invoices/${id(invoiceId)}/payment-attempts`, query, signal),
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

const merchant = (channelId: string, admin: boolean) =>
  billingPath(
    `${admin ? '/api/admin/billing' : '/api/billing'}/payment-channels/${id(channelId)}/merchant`,
  );
const ADMIN_CHANNELS = billingPath('/api/admin/billing/payment-channels');
const PLATFORM = { iamScopeType: 'PLATFORM' };

/** Payment channels and the receiving (merchant) accounts behind them. */
export const paymentChannelApi = {
  available: <T>(query: BillingQuery, signal?: AbortSignal) =>
    get<T>(`${BILLING}/payment-channels/available`, query, signal),
  merchant: <T>(channelId: string, admin: boolean, query: BillingQuery, signal?: AbortSignal) =>
    get<T>(merchant(channelId, admin), query, signal),
  saveMerchant: (
    channelId: string,
    admin: boolean,
    query: BillingQuery,
    body: unknown,
    context?: RequestContext,
  ) => send(merchant(channelId, admin), 'PUT', body, query, context),
  /** activate / deactivate / default of one association's receiving configuration. */
  receiving: (
    configurationId: string,
    operation: 'activate' | 'deactivate' | 'default',
    query: BillingQuery,
    context?: RequestContext,
  ) =>
    send(
      billingPath(`/api/billing/tenant-payment-configurations/${id(configurationId)}/${operation}`),
      'POST',
      {},
      query,
      context,
    ),
  /** Public: whether the platform can take payments, without signing in. */
  platform: <T>(signal?: AbortSignal) =>
    apiRequest<T>(billingPath('/api/billing/platform-payment-channel'), { signal }),
  adminChannels: <T>(signal?: AbortSignal) => get<T>(ADMIN_CHANNELS, PLATFORM, signal),
  setAdminChannelActive: (channelId: string, active: boolean, context?: RequestContext) =>
    send(
      `${ADMIN_CHANNELS}/${id(channelId)}/${active ? 'activate' : 'deactivate'}`,
      'POST',
      undefined,
      PLATFORM,
      context,
    ),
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
