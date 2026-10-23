import { InvoicePromotionSummary } from './InvoicePromotionSummary';
import { useCallback, useState } from 'react';
import { apiRequest } from '@/core/api';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { rows, text, type Row } from '@/shared/types/records';
import { ErrorBlock, LoadingBlock } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { invoiceStatus } from '@/features/platform';
import { BILLING_API, billingScope } from '../model/paymentExperience';
import { InvoicePaymentAttempts } from './InvoicePaymentAttempts';
import { FinancialRecordDetails } from './FinancialRecords';
import { PageControls } from '@/shared/ui/RecordView';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ContinueInvoicePayment } from './ContinueInvoicePayment';

export function PayerInvoiceDetails({
  invoiceId,
  companyId,
}: {
  invoiceId: string;
  companyId: string;
}) {
  const [recordsOpen, setRecordsOpen] = useState(false);
  const loader = useCallback(
    (signal: AbortSignal) =>
      apiRequest<Row>(`${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/checkout-summary`, {
        authenticated: true,
        signal,
        query: billingScope('COMPANY', companyId),
      }),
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
      <details
        className="rounded-lg border border-border p-4"
        onToggle={(event) => setRecordsOpen(event.currentTarget.open)}
      >
        <summary className="cursor-pointer font-semibold">Giao dịch và biên nhận</summary>
        {recordsOpen ? <PayerRecords invoiceId={invoiceId} companyId={companyId} /> : null}
      </details>
      <InvoicePaymentAttempts
        invoiceId={invoiceId}
        scopeType="COMPANY"
        scopeId={companyId}
        onSynchronized={invoice.reload}
      />
    </div>
  );
}

function PayerRecords({ invoiceId, companyId }: { invoiceId: string; companyId: string }) {
  const [page, setPage] = useState(1);
  const scope = billingScope('COMPANY', companyId);
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const options = { authenticated: true, signal, query: billingScope('COMPANY', companyId) };
      const [transactions, receipts] = await Promise.all([
        apiRequest<Row>(`${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/transactions`, {
          ...options,
          query: { ...options.query, pageNumber: page, pageSize: 20 },
        }),
        apiRequest<Row[]>(
          `${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/receipts`,
          options,
        ),
      ]);
      return {
        transactions: rows(transactions.items),
        total: Number(transactions.total),
        receipts,
      };
    },
    [companyId, invoiceId, page],
  );
  const records = useAsyncResource(loader);
  return (
    <div className="mt-4 space-y-4">
      {records.status === 'error' ? (
        <ErrorBlock error={records.error} onRetry={records.reload} />
      ) : null}
      {records.status === 'loading' && !records.data ? <LoadingBlock rows={2} /> : null}
      {records.data ? (
        <>
          {!records.data.transactions.length && !records.data.receipts.length ? (
            <p>Chưa có giao dịch được xác minh hoặc biên nhận.</p>
          ) : null}
          {records.data.transactions.map((transaction) => (
            <div
              key={text(transaction, 'paymentTransactionId')}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3"
            >
              <span>
                {formatDateTime(text(transaction, 'occurredAt') || text(transaction, 'verifiedAt'))}
              </span>
              <strong>{formatMoney(Number(transaction.amount))} đ</strong>
            </div>
          ))}
          {records.data.total > 20 ? (
            <PageControls
              page={page}
              total={records.data.total}
              onPage={setPage}
              disabled={records.status === 'loading'}
            />
          ) : null}
          {records.data.receipts.map((receipt) => (
            <div key={text(receipt, 'receiptId')}>
              <p>{text(receipt, 'receiptNumber')}</p>
              <FinancialRecordDetails
                kind="receipts"
                id={text(receipt, 'receiptId')}
                scope={scope}
              />
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
}
