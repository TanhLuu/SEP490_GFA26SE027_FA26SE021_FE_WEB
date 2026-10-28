import { ReloadButton } from '@/shared/ui/ReloadButton';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { apiRequest } from '@/core/api';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { InvoicePromotionSummary } from '@/features/payment/components/InvoicePromotionSummary';
import { ReceiverInvoiceCancellation } from '@/features/payment/components/ReceiverInvoiceCancellation';
import { FinancialRecordDetails } from '@/features/payment/components/FinancialRecords';
import { PayOsFacts } from '@/features/payment/components/PayOsFacts';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { BILLING_API } from '@/features/payment/model/paymentExperience';
import { invoiceStatus, paymentIntentStatus } from '@/features/platform/model/billingLabels';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import {
  FINANCE_API,
  financeSourceName,
  financeTransactionStatus,
  type FinanceInvoiceDetail,
} from '../model/financeContracts';
import {
  associationInvoicesHref,
  revenuePage,
  revenuePeriod,
} from '../model/associationRevenueNavigation';

export function FinanceInvoiceDetailPage() {
  const { id = '' } = useParams();
  const [search] = useSearchParams();
  const [attemptPage, setAttemptPage] = useState(1);
  const [transactionPage, setTransactionPage] = useState(1);
  const [synchronizing, setSynchronizing] = useState<string>();
  const [error, setError] = useState<string>();
  const record = useResource<FinanceInvoiceDetail>(`${FINANCE_API}/${encodeURIComponent(id)}`, {
    iamScopeType: 'PLATFORM',
    attemptPage,
    transactionPage,
    pageSize: 20,
  });
  usePaymentAutoRefresh(record.reload, { busy: record.loading || Boolean(synchronizing) });
  const data = record.data;
  const invoice = data?.invoice.invoice;
  const period = revenuePeriod(search);
  const back =
    search.has('reportPage') && period.valid && invoice
      ? associationInvoicesHref(
          invoice.tenantId,
          period.fromDate,
          period.toDate,
          revenuePage(search.get('reportPage')),
          revenuePage(search.get('invoicePage')),
        )
      : `/admin/finance/invoices${search.size ? '?' + search.toString() : ''}`;
  const synchronize = async (intentId: string) => {
    if (!record.writable || synchronizing) return;
    setSynchronizing(intentId);
    setError(undefined);
    try {
      await apiRequest(`${BILLING_API}/payment-intents/${encodeURIComponent(intentId)}/refresh`, {
        method: 'POST',
        authenticated: true,
        replayOnUnauthorized: false,
        query: { iamScopeType: 'PLATFORM' },
      });
      record.reload();
    } catch (failure) {
      setError(getErrorMessage(normalizeError(failure)));
    } finally {
      setSynchronizing(undefined);
    }
  };
  return (
    <ManagementWorkspace
      className="sa-finance-invoice-detail"
      category="Hồ sơ thanh toán"
      icon="payments"
      back={
        <Link className="font-medium text-primary" to={back}>
          ← Quay lại danh sách hóa đơn
        </Link>
      }
      header={
        <PageHeader
          title={invoice ? `Hóa đơn ${invoice.invoiceNumber}` : 'Chi tiết thanh toán'}
          description="Phân biệt khoản phải thu, từng lần thử thanh toán và giao dịch đã được hệ thống ghi nhận."
        />
      }
    >
      {record.error ? (
        <ErrorBlock error={record.error} onRetry={record.reload} />
      ) : !data || !invoice ? (
        <LoadingBlock label="Đang tải hồ sơ thanh toán..." />
      ) : (
        <div className="space-y-5">
          <Panel
            title="Tổng quan khoản thu"
            actions={
              <ReloadButton
                variant="outline"
                onClick={record.reload}
                disabled={record.loading}
                refreshing={record.loading}
              >
                Tải lại hồ sơ
              </ReloadButton>
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">{financeSourceName(invoice.sourceType)}</p>
                <p className="text-caption text-fg-muted">
                  Tạo lúc {formatDateTime(data.createdAt)} · Hạn trả{' '}
                  {formatDateTime(invoice.dueAt) ?? 'Chưa có'}
                </p>
              </div>
              <StatusBadge {...invoiceStatus(invoice.status)} />
            </div>
            <div className="sa-summary-cards mt-5 grid gap-4 sm:grid-cols-3">
              {[
                ['Tổng tiền hóa đơn', invoice.totalAmount],
                ['Đã thanh toán', invoice.paidAmount],
                ['Còn phải thu', data.remainingAmount],
              ].map(([label, amount]) => (
                <div key={label} className="rounded-lg border border-border bg-subtle p-4">
                  <p className="text-sm text-fg-muted">{label}</p>
                  <p className="mt-2 text-xl font-semibold">{formatMoney(Number(amount))}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-fg-muted">Bên trả tiền</p>
                <EntityName
                  kind={invoice.payerType === 'COMPANY' ? 'company' : 'tenant'}
                  id={invoice.payerId}
                />
              </div>
              <div>
                <p className="text-sm text-fg-muted">Bên nhận tiền</p>
                {invoice.payeeType === 'PLATFORM' ? (
                  'Nền tảng BizConnect'
                ) : (
                  <EntityName kind="tenant" id={invoice.tenantId} />
                )}
              </div>
            </div>
            {invoice.paidAt ? (
              <p className="mt-3 text-sm">Thanh toán đủ lúc {formatDateTime(invoice.paidAt)}</p>
            ) : null}
            {invoice.status === 'VOID' ? (
              <Alert>
                Hóa đơn đã hủy, không còn khoản phải thu. Các lần thanh toán và chứng từ lịch sử
                được giữ nguyên.
              </Alert>
            ) : null}
            <InvoicePromotionSummary invoice={{ ...invoice }} />
            {data.canCancel ? (
              <div className="mt-4">
                <ReceiverInvoiceCancellation
                  invoiceId={id}
                  tenantId={invoice.tenantId}
                  version={invoice.version}
                  onCancelled={record.reload}
                  disabled={!record.writable}
                />
              </div>
            ) : null}
          </Panel>
          <Panel title="Nội dung hóa đơn">
            {data.invoice.lines.length ? (
              <DataTable
                caption="Các khoản trên hóa đơn"
                rows={data.invoice.lines}
                rowKey={(r) => r.invoiceLineId}
                columns={[
                  { header: 'Nội dung', cell: (r) => r.descriptionSnapshot },
                  { header: 'Số lượng', align: 'right', cell: (r) => r.quantity },
                  { header: 'Đơn giá', align: 'right', cell: (r) => formatMoney(r.unitPrice) },
                  { header: 'Thành tiền', align: 'right', cell: (r) => formatMoney(r.amount) },
                ]}
              />
            ) : (
              <EmptyBlock title="Chưa có dòng chi tiết hóa đơn" />
            )}
          </Panel>
          <Panel title={`Các lần thanh toán (${data.attempts.total})`}>
            <p className="mb-4 text-sm text-fg-muted">
              Một hóa đơn có thể có nhiều lần tạo đơn PayOS. Lần đang chờ, hết hạn hoặc hủy không
              đồng nghĩa với đã thu tiền. Đối soát chỉ chạy khi bấm nút.
            </p>
            {error ? <Alert tone="danger">{error}</Alert> : null}
            {data.attempts.items.length ? (
              <ul className="space-y-3">
                {data.attempts.items.map(({ attempt, canRefresh }) => (
                  <li
                    key={attempt.paymentIntentId}
                    className="space-y-3 rounded-lg border border-border p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-medium">
                          {attempt.provider} · Mã đơn {attempt.providerReference ?? 'Chưa có'}
                        </p>
                        <p className="text-caption text-fg-muted">
                          Tạo lúc {formatDateTime(attempt.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <strong>{formatMoney(attempt.amount)}</strong>
                        <StatusBadge {...paymentIntentStatus(attempt.status)} />
                        {canRefresh ? (
                          <Button
                            variant="outline"
                            disabled={!record.writable || Boolean(synchronizing)}
                            onClick={() => void synchronize(attempt.paymentIntentId)}
                          >
                            {synchronizing === attempt.paymentIntentId
                              ? 'Đang đối soát...'
                              : 'Đối soát PayOS'}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    {Number(attempt.providerAmountPaid) > 0 && attempt.status !== 'SUCCEEDED' ? (
                      <Alert tone="warning">
                        PayOS ghi nhận có tiền nhưng hệ thống chưa xác minh hoàn tất. Không xem
                        khoản này là đã thanh toán đủ.
                      </Alert>
                    ) : null}
                    <PayOsFacts intent={attempt} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyBlock title="Chưa có lần thanh toán nào" />
            )}
            {data.attempts.total > data.attempts.pageSize ? (
              <Pagination
                page={attemptPage}
                totalPages={Math.ceil(data.attempts.total / data.attempts.pageSize)}
                totalCount={data.attempts.total}
                onPageChange={setAttemptPage}
                disabled={record.loading}
              />
            ) : null}
          </Panel>
          <Panel title={`Giao dịch đã ghi nhận (${data.transactions.total})`}>
            <p className="mb-4 text-sm text-fg-muted">
              Giao dịch là bản ghi thu tiền; mã giao dịch ngân hàng/PayOS khác với mã hóa đơn và mã
              lần thanh toán.
            </p>
            {data.transactions.items.length ? (
              <DataTable
                caption="Giao dịch của hóa đơn"
                rows={data.transactions.items}
                rowKey={(r) => r.paymentTransactionId}
                columns={[
                  {
                    header: 'Mã giao dịch',
                    cell: (r) => (
                      <span className="break-all font-mono text-sm">
                        {r.providerTransactionId ?? r.paymentTransactionId}
                      </span>
                    ),
                  },
                  {
                    header: 'Thời điểm giao dịch',
                    cell: (r) => formatDateTime(r.occurredAt ?? r.createdAt),
                  },
                  {
                    header: 'Xác minh lúc',
                    cell: (r) => formatDateTime(r.verifiedAt) ?? 'Chưa xác minh',
                  },
                  { header: 'Số tiền', align: 'right', cell: (r) => formatMoney(r.amount) },
                  {
                    header: 'Trạng thái',
                    cell: (r) => <StatusBadge {...financeTransactionStatus(r)} />,
                  },
                ]}
              />
            ) : (
              <EmptyBlock
                title="Chưa có giao dịch được ghi nhận"
                description="Hóa đơn hoặc đơn PayOS đang chờ không tự tạo bằng chứng thanh toán thành công."
              />
            )}
            {data.transactions.total > data.transactions.pageSize ? (
              <Pagination
                page={transactionPage}
                totalPages={Math.ceil(data.transactions.total / data.transactions.pageSize)}
                totalCount={data.transactions.total}
                onPageChange={setTransactionPage}
                disabled={record.loading}
              />
            ) : null}
          </Panel>
          <Panel title="Biên nhận">
            {data.receipts.length ? (
              <ul className="space-y-3">
                {data.receipts.map((receipt) => (
                  <li
                    key={receipt.receiptId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4"
                  >
                    <div>
                      <p className="font-medium">{receipt.receiptNumber}</p>
                      <p className="text-caption text-fg-muted">
                        Phát hành {formatDateTime(receipt.issuedAt)}
                      </p>
                      <p className="break-all text-caption text-fg-muted">
                        Giao dịch:{' '}
                        {data.transactions.items.find(
                          (t) => t.paymentTransactionId === receipt.paymentTransactionId,
                        )?.providerTransactionId ?? receipt.paymentTransactionId}
                      </p>
                    </div>
                    <FinancialRecordDetails
                      kind="receipts"
                      id={receipt.receiptId}
                      scope={{ iamScopeType: 'PLATFORM' }}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyBlock
                title="Chưa có biên nhận"
                description="Biên nhận do backend tự phát hành sau khi xác minh thanh toán đủ."
              />
            )}
          </Panel>
          <Panel title="Lịch sử hóa đơn">
            {data.invoice.history.length ? (
              <ol className="space-y-3">
                {data.invoice.history.map((item) => (
                  <li key={item.invoiceStatusHistoryId} className="border-l-2 border-border pl-4">
                    <p className="font-medium">
                      {item.fromStatus ? invoiceStatus(item.fromStatus).label + ' → ' : ''}
                      {invoiceStatus(item.toStatus).label}
                    </p>
                    <p className="text-caption text-fg-muted">
                      {formatDateTime(item.changedAt)} ·{' '}
                      {item.changedByType === 'SYSTEM'
                        ? 'Hệ thống'
                        : item.changedByType === 'PROVIDER'
                          ? 'Nhà cung cấp thanh toán'
                          : 'Người quản trị'}
                    </p>
                    {item.reason ? <p className="text-sm">{item.reason}</p> : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-fg-muted">Chưa có thay đổi trạng thái.</p>
            )}
          </Panel>
        </div>
      )}
    </ManagementWorkspace>
  );
}
