import { useCallback, useState } from 'react';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { rows, text, type Row } from '@/shared/types/records';
import { Alert, Button, ErrorBlock, LoadingBlock, PageHeader, StatusBadge } from '@/shared/ui';
import { PageControls } from '@/shared/ui/RecordView';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { invoiceStatus } from '@/features/platform';
import { BILLING_API, billingScope } from '../model/paymentExperience';
import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { PayerInvoiceDetails } from '../components/PayerInvoiceDetails';

export function TransactionHistoryPage() {
  const { accessContext } = useAuth();
  const companyId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [sourceType, setSourceType] = useState('');
  const [selected, setSelected] = useState<string>();
  const loader = useCallback(
    async (signal: AbortSignal) => {
      if (!companyId) return null;
      return apiRequest<Row>(`${BILLING_API}/invoices`, {
        authenticated: true,
        signal,
        query: {
          ...billingScope('COMPANY', companyId),
          page,
          pageSize: 20,
          status: status || undefined,
          sourceType: sourceType || undefined,
        },
      });
    },
    [companyId, page, status, sourceType],
  );
  const history = useAsyncResource(loader);
  usePaymentAutoRefresh(history.reload, {
    busy: history.status === 'loading',
    enabled: !!companyId,
  });
  const invoices = history.data ? rows(history.data.items) : [];
  const selectClass =
    'mt-1 block min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        title="Lịch sử giao dịch"
        description="Xem các đơn thanh toán phí hội viên và sự kiện, kể cả khi bạn đã rời hiệp hội."
        actions={
          <Button
            variant="outline"
            disabled={history.status === 'loading'}
            onClick={history.reload}
          >
            Tải lại
          </Button>
        }
      />
      <div className="grid gap-4 rounded-xl border border-border bg-surface p-5 sm:grid-cols-2">
        <label className="text-caption font-medium">
          Trạng thái
          <select
            className={selectClass}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
              setSelected(undefined);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="PAID">Đã thanh toán</option>
            <option value="ISSUED">Chờ thanh toán</option>
            <option value="VOID">Đã hủy</option>
          </select>
        </label>
        <label className="text-caption font-medium">
          Loại giao dịch
          <select
            className={selectClass}
            value={sourceType}
            onChange={(event) => {
              setSourceType(event.target.value);
              setPage(1);
              setSelected(undefined);
            }}
          >
            <option value="">Tất cả giao dịch</option>
            <option value="MEMBERSHIP_FEE">Phí hội viên</option>
            <option value="EVENT_FEE">Phí sự kiện</option>
          </select>
        </label>
      </div>
      {history.status === 'error' ? (
        <ErrorBlock error={history.error} onRetry={history.reload} />
      ) : null}
      {history.status === 'loading' && !history.data ? <LoadingBlock /> : null}
      {history.status === 'success' && invoices.length === 0 ? (
        <Alert>Chưa có đơn thanh toán phù hợp.</Alert>
      ) : null}
      <div className="space-y-4">
        {invoices.map((invoice) => {
          const invoiceId = text(invoice, 'invoiceId');
          const paid = invoice.status === 'PAID';
          return (
            <article
              key={invoiceId}
              className="space-y-4 rounded-xl border border-border bg-surface p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{text(invoice, 'invoiceNumber')}</h2>
                  <p className="mt-1 text-caption text-fg-secondary">
                    {invoice.sourceType === 'EVENT_FEE' ? 'Phí sự kiện' : 'Phí hội viên'} ·{' '}
                    <EntityName kind="tenant" id={text(invoice, 'tenantId')} />
                  </p>
                </div>
                <StatusBadge {...invoiceStatus(text(invoice, 'status'))} />
              </div>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-title font-semibold">
                    {formatMoney(Number(invoice.totalAmount))} đ
                  </p>
                  <p className="text-caption text-fg-muted">
                    {paid ? 'Thanh toán lúc' : 'Phát hành lúc'}{' '}
                    {formatDateTime(text(invoice, paid ? 'paidAt' : 'issuedAt')) ||
                      'Chưa có thông tin'}
                  </p>
                </div>
                <Button
                  variant="outline"
                  aria-expanded={selected === invoiceId}
                  onClick={() => setSelected(selected === invoiceId ? undefined : invoiceId)}
                >
                  {selected === invoiceId ? 'Thu gọn' : 'Xem chi tiết'}
                </Button>
              </div>
              {selected === invoiceId && companyId ? (
                <div className="border-t border-border pt-4">
                  <PayerInvoiceDetails
                    key={`${companyId}-${invoiceId}`}
                    invoiceId={invoiceId}
                    companyId={companyId}
                  />
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
      {history.data ? (
        <PageControls
          page={page}
          total={Number(history.data.total)}
          disabled={history.status === 'loading'}
          onPage={(next) => {
            setPage(next);
            setSelected(undefined);
          }}
        />
      ) : null}
    </div>
  );
}
