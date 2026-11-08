import { apiRequest } from '@/core/api';
import { createWebStore, type KeyValueStore } from '@/core/storage';
import { PaymentAttemptStore, paymentAttemptFinished } from '@/features/platform';
import { BILLING_API, billingScope, type PaymentRequest } from './paymentExperience';

interface InvoiceLaunch {
  intent: {
    paymentIntentId: string;
    clientRequestId?: string;
    status: string;
    providerAmountPaid?: number | null;
  };
  payUrl: string | null;
}

const storage = createWebStore(() => window.localStorage);

/** Resume one invoice using the same references as membership and event checkout. */
export async function resumeInvoiceCheckout(
  accountId: string,
  companyId: string,
  invoiceId: string,
  signal?: AbortSignal,
  transport: PaymentRequest = apiRequest,
  references: KeyValueStore = storage,
  returnPath = '/business/payments',
  restartClosed = false,
): Promise<string | null> {
  const attempts = new PaymentAttemptStore(
    references,
    (id) => `bizconnect.payment.${accountId}.${id}`,
  );
  const attempt = attempts.begin(invoiceId);
  const result = await transport<InvoiceLaunch>(
    `${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/payment-intents`,
    {
      method: 'POST',
      authenticated: true,
      replayOnUnauthorized: false,
      signal,
      query: billingScope('COMPANY', companyId),
      body: {
        clientRequestId: attempt.clientRequestId,
        returnOrigin: window.location.origin,
        returnPath,
      },
    },
  );
  attempts.recordIntent(invoiceId, result.intent.paymentIntentId, result.intent.clientRequestId);
  if (result.intent.status === 'SUCCEEDED' || paymentAttemptFinished(result.intent)) {
    attempts.finish(invoiceId);
    if (restartClosed && ['FAILED', 'CANCELLED', 'EXPIRED'].includes(result.intent.status)) {
      const invoice = await transport<{ status: string; paidAmount?: number }>(
        `${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/checkout-summary`,
        {
          authenticated: true,
          signal,
          query: billingScope('COMPANY', companyId),
        },
      );
      if (invoice.status === 'ISSUED' && Number(invoice.paidAmount ?? 0) === 0)
        return resumeInvoiceCheckout(
          accountId,
          companyId,
          invoiceId,
          signal,
          transport,
          references,
          returnPath,
          false,
        );
    }
    return null;
  }
  if (Number(result.intent.providerAmountPaid) > 0)
    throw new Error(
      'Đã ghi nhận tiền tại PayOS. Vui lòng kiểm tra giao dịch trước khi chuyển thêm.',
    );
  if (!['CREATED', 'PENDING'].includes(result.intent.status) || !result.payUrl)
    throw new Error('Chưa lấy được link thanh toán. Vui lòng thử lại với cùng hóa đơn.');
  const url = new URL(result.payUrl);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    !(url.hostname === 'payos.vn' || url.hostname.endsWith('.payos.vn'))
  )
    throw new Error('Link thanh toán không hợp lệ. Vui lòng tải lại giao dịch.');
  return url.href;
}
