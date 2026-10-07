// Billing shapes reached by the Platform experience: the initial-billing passthrough of Platform
// (`/api/association-registrations/{id}/initial-billing/*`) and the public Billing user APIs used for
// Platform subscription renewal payment. Billing owns money; these are read-only views.

export type InvoiceStatus =
  'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'VOID' | 'REFUNDED';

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
  currency: string;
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
export interface PaymentIntent {
  paymentIntentId: string;
  invoiceId: string;
  clientRequestId: string;
  requestedAmount: number;
  currency: string;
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
    currency: string;
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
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
