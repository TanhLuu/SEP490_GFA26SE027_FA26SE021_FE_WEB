export const FINANCE_API = '/billing-payment/api/admin/billing/finance/invoices';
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
export interface FinanceInvoiceRow {
  invoice: FinanceInvoice;
  createdAt: string;
  remainingAmount: number;
  attemptCount: number;
  verifiedTransactionCount: number;
  latestAttemptStatus: string | null;
  canCancel: boolean;
}
export interface FinanceInvoicePage extends FinancePage<FinanceInvoiceRow> {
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
export interface FinanceAttempt {
  paymentIntentId: string;
  amount: number;
  status: string;
  provider: string;
  providerReference: string | null;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  providerStatus: string | null;
  providerAmountPaid: number | null;
  expiresAt: string | null;
  providerSyncedAt: string | null;
  providerDetails?: import('@/features/payment/model/payOsContracts').PayOsIntentFacts['providerDetails'];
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
export interface FinanceReceipt {
  receiptId: string;
  invoiceId: string;
  paymentTransactionId: string;
  receiptNumber: string;
  issuedAt: string;
  objectKey: string | null;
}
export interface FinanceInvoiceDetail {
  invoice: {
    invoice: FinanceInvoice;
    lines: {
      invoiceLineId: string;
      descriptionSnapshot: string;
      quantity: number;
      unitPrice: number;
      amount: number;
    }[];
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
  createdAt: string;
  remainingAmount: number;
  canCancel: boolean;
  attempts: FinancePage<{ attempt: FinanceAttempt; canRefresh: boolean }>;
  transactions: FinancePage<FinanceTransaction>;
  receipts: FinanceReceipt[];
}
const sourceNames: Record<string, string> = {
  PLATFORM_SUBSCRIPTION: 'Gói nền tảng',
  MEMBERSHIP_FEE: 'Phí hội viên',
  EVENT_FEE: 'Phí sự kiện',
};
export const financeSourceName = (source: string) => sourceNames[source] ?? source;

export function financeTransactionStatus(transaction: FinanceTransaction): {
  label: string;
  tone: import('@/shared/ui').StatusTone;
} {
  if (transaction.status === 'SUCCEEDED')
    return transaction.verifiedAt
      ? { label: 'Đã xác minh thành công', tone: 'success' }
      : { label: 'Thành công (thiếu thời điểm xác minh)', tone: 'warning' };
  const states: Record<string, { label: string; tone: 'warning' | 'danger' | 'neutral' }> = {
    PENDING: { label: 'Đang chờ', tone: 'warning' },
    FAILED: { label: 'Thất bại', tone: 'danger' },
    REVERSED: { label: 'Đã đảo giao dịch', tone: 'neutral' },
  };
  return states[transaction.status] ?? { label: transaction.status, tone: 'neutral' };
}
