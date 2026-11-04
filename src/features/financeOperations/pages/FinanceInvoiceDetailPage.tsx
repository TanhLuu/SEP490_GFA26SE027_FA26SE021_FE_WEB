import { Link, useParams, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { InvoicePromotionSummary } from '@/features/payment/components/InvoicePromotionSummary';
import { ReceiverInvoiceCancellation } from '@/features/payment/components/ReceiverInvoiceCancellation';
import { invoiceStatus } from '@/features/platform/model/billingLabels';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import {
  FINANCE_API,
  financeSourceName,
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
  const record = useResource<FinanceInvoiceDetail>(`${FINANCE_API}/${encodeURIComponent(id)}`, {
    iamScopeType: 'PLATFORM',
    pageSize: 20,
  });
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
        />
      }
    >
      {record.error ? (
        <ErrorBlock error={record.error} onRetry={record.reload} />
      ) : !data || !invoice ? (
        <LoadingBlock label="Đang tải hồ sơ thanh toán..." />
      ) : (
        <div className="sa-invoice-sections space-y-5">
          <Panel title="Tổng quan khoản thu">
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
            <dl className="sa-invoice-totals mt-5 grid gap-4 sm:grid-cols-3">
              {[
                ['Tổng tiền hóa đơn', invoice.totalAmount],
                ['Đã thanh toán', invoice.paidAmount],
                ['Còn phải thu', data.remainingAmount],
              ].map(([label, amount]) => (
                <div key={label}>
                  <dt className="text-sm text-fg-muted">{label}</dt>
                  <dd className="text-xl font-semibold">{formatMoney(Number(amount))}</dd>
                </div>
              ))}
            </dl>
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
