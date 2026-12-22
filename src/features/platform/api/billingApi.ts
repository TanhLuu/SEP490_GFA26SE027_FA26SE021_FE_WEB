import { apiRequest, billingPath } from '@/core/api';
import type {
  BillingInvoice,
  BillingPage,
  PaymentLaunch,
  PaymentStatus,
  UnreconciledPayment,
} from '../model/billingContracts';

/**
 * Billing selects the IAM evaluation context from these query parameters; IAM's live answer is the
 * only source of authority (BILLING-PAYMENT-FE-INTEGRATION.md).
 */
export type BillingScope =
  { iamScopeType: 'PLATFORM' } | { iamScopeType: 'TENANT'; iamScopeId: string };

const id = encodeURIComponent;

/**
 * Public Billing user APIs needed by Platform subscriptions. Never the `/api/internal/**` source
 * APIs (blocked by the Gateway and reserved for services).
 */
export const billingApi = {
  /** Platform subscription invoices of a tenant (AA of that tenant, or SUPER_ADMIN). */
  subscriptionInvoices(
    scope: BillingScope,
    tenantId: string,
    sourceId: string | undefined,
    signal?: AbortSignal,
  ) {
    return apiRequest<BillingPage<BillingInvoice>>(billingPath('/api/billing/invoices'), {
      authenticated: true,
      query: {
        ...scope,
        tenantId,
        sourceType: 'PLATFORM_SUBSCRIPTION',
        sourceId,
        page: 1,
        pageSize: 50,
      },
      signal,
    });
  },

  /** Super Admin: money the provider confirmed after its invoice could no longer take it. */
  unreconciledPayments(tenantId: string, signal?: AbortSignal) {
    return apiRequest<UnreconciledPayment[]>(
      billingPath(`/api/admin/billing/finance/tenants/${id(tenantId)}/unreconciled-payments`),
      { authenticated: true, signal },
    );
  },

  /** Records how that money was handled outside BizConnect; returns what is left. */
  reconcilePayment(tenantId: string, paymentIntentId: string, note: string, signal?: AbortSignal) {
    return apiRequest<UnreconciledPayment[]>(
      billingPath(
        `/api/admin/billing/finance/tenants/${id(tenantId)}/unreconciled-payments/${id(paymentIntentId)}/reconcile`,
      ),
      { method: 'POST', authenticated: true, body: { note }, signal },
    );
  },

  /** Tenant-payer invoice payment. Reuse `clientRequestId` for the same logical attempt. */
  startPayment(
    scope: BillingScope,
    invoiceId: string,
    clientRequestId: string,
    signal?: AbortSignal,
  ) {
    return apiRequest<PaymentLaunch>(
      billingPath(`/api/billing/invoices/${id(invoiceId)}/payment-intents`),
      {
        method: 'POST',
        authenticated: true,
        query: { ...scope },
        body: {
          clientRequestId,
          returnOrigin: window.location.origin,
          returnPath: '/association/subscription',
        },
        signal,
      },
    );
  },

  paymentStatus(scope: BillingScope, paymentIntentId: string, signal?: AbortSignal) {
    return apiRequest<PaymentStatus>(
      billingPath(`/api/billing/payment-intents/${id(paymentIntentId)}`),
      { authenticated: true, query: { ...scope }, signal },
    );
  },

  /** Asks Billing to reconcile with the provider query API. Never marks anything paid by itself. */
  refreshPayment(scope: BillingScope, paymentIntentId: string, signal?: AbortSignal) {
    return apiRequest<unknown>(
      billingPath(`/api/billing/payment-intents/${id(paymentIntentId)}/refresh`),
      { method: 'POST', authenticated: true, query: { ...scope }, signal },
    );
  },
};
