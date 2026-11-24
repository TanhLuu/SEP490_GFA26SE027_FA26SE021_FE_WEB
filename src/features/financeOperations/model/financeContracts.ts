export interface FinanceInvoice {
  invoiceId: string;
  invoiceNumber: string;
  tenantId: string;
  sourceType: 'PLATFORM_SUBSCRIPTION' | 'MEMBERSHIP_FEE' | 'EVENT_FEE';
  sourceId: string;
  payerType: 'TENANT' | 'COMPANY';
  payerId: string;
  payeeType: 'PLATFORM' | 'TENANT';
  payeeId: string | null;
  description: string;
  priceSourceType: string;
  priceSourceId: string | null;
  subtotal: number;
  totalAmount: number;
  paidAmount: number;
  status: string;
  issuedAt: string | null;
  dueAt: string | null;
  paidAt: string | null;
  version: number;
  discountAmount: number;
  discountDescription: string | null;
}
export interface FinancePage<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  total: number;
}
export interface FinanceInvoicePage extends FinancePage<FinanceInvoice> {
  unlinkedTransactions: FinancePage<FinanceTransaction>;
  summary: {
    invoiceCount: number;
    unpaidInvoiceCount: number;
    paidInvoiceCount: number;
    remainingAmount: number;
    platformReceivedAmount: number;
    associationReceivedAmount: number;
  };
}
export interface FinanceTransaction {
  paymentTransactionId: string;
  paymentIntentId: string | null;
  providerTransactionId: string | null;
  transactionType: string;
  status: string;
  amount: number;
  occurredAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
}
export interface FinanceInvoiceDetail {
  invoice: {
    invoice: FinanceInvoice;
    history: {
      invoiceStatusHistoryId: string;
      fromStatus: string | null;
      toStatus: string;
      reason: string | null;
      changedByType: string;
      changedById: string | null;
      changedAt: string;
    }[];
  };
  canCancel: boolean;
}
