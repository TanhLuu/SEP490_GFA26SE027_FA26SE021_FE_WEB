import { InvoicePromotionSummary } from './InvoicePromotionSummary';
import { useCallback } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { text } from '@/shared/types/records';
import { ErrorBlock, LoadingBlock } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { invoiceStatus } from '@/features/platform';
import { invoiceApi } from '../api/paymentApi';
import { InvoicePaymentAttempts } from './InvoicePaymentAttempts';
import { ContinueInvoicePayment } from './ContinueInvoicePayment';

export function PayerInvoiceDetails({
  invoiceId,
  companyId,
}: {
  invoiceId: string;
  companyId: string;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => invoiceApi.checkoutSummary('COMPANY', companyId, invoiceId, signal),
    [invoiceId, companyId],
  );
  const invoice = useAsyncResource(loader);
  return (
    <div className="space-y-4">
      {invoice.status === 'error' ? (
        <ErrorBlock error={invoice.error} onRetry={invoice.reload} />
      ) : null}
      {invoice.data ? (
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-caption text-fg-muted">Mã hóa đơn</dt>
            <dd>{text(invoice.data, 'invoiceNumber') || invoiceId}</dd>
          </div>
          <div>
            <dt className="text-caption text-fg-muted">Trạng thái hóa đơn</dt>
            <dd>{invoiceStatus(text(invoice.data, 'status')).label}</dd>
          </div>
          <div>
            <dt className="text-caption text-fg-muted">Đã thanh toán</dt>
            <dd>{formatMoney(Number(invoice.data.paidAmount))} đ</dd>
          </div>
        </dl>
      ) : invoice.status === 'loading' ? (
        <LoadingBlock rows={2} />
      ) : null}
      {invoice.data ? <InvoicePromotionSummary invoice={invoice.data} /> : null}
      {invoice.data?.status === 'ISSUED' &&
      Number(invoice.data.remainingAmount) > 0 &&
      Number(invoice.data.paidAmount) === 0 ? (
        <ContinueInvoicePayment
          invoiceId={invoiceId}
          companyId={companyId}
          disabled={invoice.status !== 'success'}
          onUpdated={invoice.reload}
        />
      ) : null}
      <InvoicePaymentAttempts
        invoiceId={invoiceId}
        scopeType="COMPANY"
        scopeId={companyId}
        onSynchronized={invoice.reload}
      />
    </div>
  );
}
