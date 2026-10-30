import type { PayOsIntentFacts } from '@/features/payment/model/payOsContracts';

// Billing shapes reached by the Platform experience: the initial-billing passthrough of Platform
// (`/api/association-registrations/{id}/initial-billing/*`) and the public Billing user APIs used for
// Platform subscription renewal payment. Billing owns money; these are read-only views.

export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'PAID' | 'VOID';

export type PaymentIntentStatus =
  'CREATED' | 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'EXPIRED';

/** Billing `InvoiceResultV1`. */
export interface BillingInvoice {
  invoiceId: string;
  invoiceNumber: string;
  tenantId: string;
  sourceType: string;
  sourceId: string;
  payerType: string;
  payerId: string;
  payeeType: string;
  payeeId: string | null;
  subtotal: number;
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
  issuedAt: string | null;
  dueAt: string | null;
  version: number;
}

/** Billing `InvoiceDetail`. */
export interface BillingInvoiceDetail {
  invoice: BillingInvoice;
  lines: {
    invoiceLineId: string;
    descriptionSnapshot: string;
    quantity: number;
    unitPrice: number;
    amount: number;
  }[];
  history: {
    invoiceStatusHistoryId: string;
    fromStatus: InvoiceStatus | null;
    toStatus: InvoiceStatus;
    reason: string | null;
    changedAt: string;
  }[];
}

/** Billing `PaymentIntentView`. */
export interface PaymentIntent extends PayOsIntentFacts {
  providerStatus?: string | null;
  providerAmountPaid?: number | null;
  paymentIntentId: string;
  invoiceId: string;
  clientRequestId: string;
  requestedAmount: number;
  status: PaymentIntentStatus;
  providerReference: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Billing `PaymentLaunch`: the provider page comes only from the backend. */
export interface PaymentLaunch {
  intent: PaymentIntent;
  payUrl: string | null;
}

/** Billing `PaymentStatusView`. */
export interface PaymentStatus {
  intent: PaymentIntent;
  invoice: {
    invoiceId: string;
    status: InvoiceStatus;
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
    invoiceNumber?: string;
    issuedAt?: string | null;
    dueAt?: string | null;
    sourceType?: string;
    sourceId?: string;
    tenantId?: string;
    paidAt: string | null;
    version: number;
  };
}

/** Billing `Page<T>`. */
export interface BillingPage<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  total: number;
}
