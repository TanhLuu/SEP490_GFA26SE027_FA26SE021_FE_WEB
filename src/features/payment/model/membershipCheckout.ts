import { apiRequest } from '@/core/api';
import { AppError, getErrorMessage, normalizeError } from '@/core/errors';
import { row, rows, text, type Row } from '@/shared/types/records';
import { resumeInvoiceCheckout } from './invoiceCheckout';
import { BILLING_API, billingScope, type PaymentRequest } from './paymentExperience';

export interface MembershipCheckoutRequest {
  subscriptionId: string;
  invoiceId: string;
  expectedAmount?: number;
}

/** Called only after a user's purchase confirmation or explicit payment click. */
export async function membershipCheckout(
  accountId: string,
  companyId: string,
  membershipId: string,
  expected: MembershipCheckoutRequest,
  transport: PaymentRequest = apiRequest,
): Promise<string | null> {
  const base = `/company-membership/api/companies/${companyId}/memberships/${membershipId}`;
  await transport<Row>(base, { authenticated: true });
  const purchases = await transport<Row[]>(`${base}/package-subscriptions`, {
    authenticated: true,
  });
  const purchase = rows(purchases)
    .map((item) => row(item.subscription))
    .find(
      (item) =>
        item.subscriptionId === expected.subscriptionId &&
        item.billingInvoiceId === expected.invoiceId &&
        item.status === 'PENDING',
    );
  if (!purchase) throw new AppError({ category: 'conflict', code: 'PAYMENT_SOURCE_CHANGED' });
  const summary = () =>
    transport<Row>(
      `${BILLING_API}/invoices/${encodeURIComponent(expected.invoiceId)}/checkout-summary`,
      {
        authenticated: true,
        query: billingScope('COMPANY', companyId),
      },
    );
  const invoice = await summary();
  if (invoice.status !== 'ISSUED' || Number(invoice.paidAmount ?? 0) > 0)
    throw new AppError({ category: 'conflict', code: 'PAYMENT_NOT_PAYABLE' });
  if (expected.expectedAmount !== undefined && invoice.totalAmount !== expected.expectedAmount)
    throw new AppError({ category: 'conflict', code: 'PAYMENT_AMOUNT_CHANGED' });
  const url = await resumeInvoiceCheckout(
    accountId,
    companyId,
    expected.invoiceId,
    undefined,
    transport,
    undefined,
    `/business/payments/membership/${membershipId}`,
    true,
  );
  const fresh = await summary();
  return fresh.status === 'ISSUED' && Number(fresh.paidAmount ?? 0) === 0 ? url : null;
}

export function createdMembershipCheckout(
  value: unknown,
  expectedAmount?: number,
): MembershipCheckoutRequest | null {
  const purchase = row(row(value).purchase);
  const term = row(purchase.subscription);
  const invoiceId = text(term, 'billingInvoiceId'),
    subscriptionId = text(term, 'subscriptionId');
  return invoiceId && subscriptionId ? { invoiceId, subscriptionId, expectedAmount } : null;
}

export function membershipCheckoutError(error: unknown): string {
  const failure = normalizeError(error);
  if (failure.code === 'PAYMENT_AMOUNT_CHANGED')
    return 'Số tiền trên hóa đơn đã khác thông tin vừa xem. Mở chi tiết thanh toán để kiểm tra số tiền và xác nhận lại.';
  if (failure.code === 'PAYMENT_SOURCE_CHANGED')
    return 'Yêu cầu thanh toán đã thay đổi. Vui lòng tải lại gói hội viên.';
  if (failure.code === 'PAYMENT_NOT_PAYABLE')
    return 'Khoản này đã nhận tiền hoặc không còn chờ thanh toán. Hãy cập nhật trạng thái trước khi tiếp tục.';
  return getErrorMessage(failure);
}
