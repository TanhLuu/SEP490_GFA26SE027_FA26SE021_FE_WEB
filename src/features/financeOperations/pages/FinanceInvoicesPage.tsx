import { useState, useMemo } from 'react';
import { Link } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { invoiceStatus } from '@/features/platform/model/billingLabels';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import {
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
  type Column,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import { BILLING_API } from '@/features/payment/model/paymentExperience';

const PAGE_SIZE = 20;

const STATUS_FILTERS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'ISSUED', label: 'Chờ thanh toán' },
  { value: 'PAID', label: 'Đã thanh toán' },
  { value: 'PARTIALLY_PAID', label: 'Thanh toán một phần' },
  { value: 'OVERDUE', label: 'Quá hạn' },
  { value: 'DRAFT', label: 'Nháp' },
  { value: 'VOID', label: 'Đã hủy' },
];

export function FinanceInvoicesPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInvoice, setSearchInvoice] = useState('');

  const resource = useResource<Row>(`${BILLING_API}/invoices`, {
    iamScopeType: 'PLATFORM',
    sourceType: 'PLATFORM_SUBSCRIPTION',
    page,
    pageSize: PAGE_SIZE,
    status: statusFilter || null,
  });

  const invoiceItems = useMemo(() => {
    if (!resource.data) return [];
    const all = rows(resource.data.items);
    if (!searchInvoice.trim()) return all;
    const q = searchInvoice.trim().toLowerCase();
    return all.filter((r) => text(r, 'invoiceNumber').toLowerCase().includes(q));
  }, [resource.data, searchInvoice]);

  const columns: Column<Row>[] = [
    {
      header: 'Số hóa đơn',
      cell: (r) => (
        <Link
          to={`/admin/finance/invoices/${r.invoiceId}`}
          className="font-semibold text-primary hover:underline"
        >
          {text(r, 'invoiceNumber')}
        </Link>
      ),
    },
    {
      header: 'Hiệp hội chi trả',
      cell: (r) => (
        <div className="font-medium text-fg truncate max-w-[220px]">
          <EntityName kind="tenant" id={text(r, 'payerId')} />
        </div>
      ),
    },
    {
      header: 'Tổng tiền',
      cell: (r) => (
        <span className="font-semibold text-fg">{formatMoney(Number(r.totalAmount))}</span>
      ),
      align: 'right',
    },
    {
      header: 'Đã thanh toán',
      cell: (r) => (
        <span
          className={Number(r.paidAmount) > 0 ? 'text-emerald-600 font-medium' : 'text-fg-muted'}
        >
          {formatMoney(Number(r.paidAmount))}
        </span>
      ),
      align: 'right',
      hideOnMobile: true,
    },
    {
      header: 'Hạn thanh toán',
      cell: (r) => {
        const dueAt = text(r, 'dueAt');
        const isOverdue =
          text(r, 'status') === 'OVERDUE' ||
          (dueAt && Date.parse(dueAt) < Date.now() && text(r, 'status') !== 'PAID');
        return (
          <span className={isOverdue ? 'text-red-600 font-medium' : 'text-fg-secondary'}>
            {formatDateTime(dueAt) || '—'}
          </span>
        );
      },
      hideOnMobile: true,
    },
    {
      header: 'Trạng thái',
      cell: (r) => <StatusBadge {...invoiceStatus(text(r, 'status'))} />,
    },
    {
      header: '',
      cell: (r) => (
        <Link
          to={`/admin/finance/invoices/${r.invoiceId}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Xem</span>
          <Icon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      ),
      align: 'right',
    },
  ];

  return (
    <div className="flex flex-col gap-5 w-full max-w-5xl">
      <PageHeader
        title="Hóa đơn & thanh toán"
        description="Hóa đơn gói nền tảng của các hiệp hội. Mở từng hóa đơn để xem các lần thanh toán, giao dịch và biên nhận."
      />

      {/* Clean Single-Row Filter */}
      <Panel>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="w-full sm:max-w-sm">
            <input
              type="text"
              placeholder="Tìm theo số hóa đơn..."
              value={searchInvoice}
              onChange={(e) => setSearchInvoice(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary shadow-xs"
            />
          </div>

          <div className="flex w-full sm:w-auto items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary shadow-xs"
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>

            {(statusFilter || searchInvoice) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setStatusFilter('');
                  setSearchInvoice('');
                  setPage(1);
                }}
              >
                Xóa lọc
              </Button>
            )}
          </div>
        </div>
      </Panel>

      {/* Table */}
      <Panel>
        {resource.error ? (
          <ErrorBlock error={resource.error} onRetry={resource.reload} />
        ) : resource.loading && !resource.data ? (
          <LoadingBlock label="Đang tải danh sách hóa đơn..." />
        ) : invoiceItems.length === 0 ? (
          <EmptyBlock
            icon="payments"
            title="Không có hóa đơn phù hợp"
            description="Hãy thử chọn trạng thái khác hoặc xóa từ khóa tìm kiếm."
          />
        ) : (
          <div className="flex flex-col gap-4">
            <DataTable
              caption="Danh sách hóa đơn"
              columns={columns}
              rows={invoiceItems}
              rowKey={(r) => text(r, 'invoiceId')}
            />
            {resource.data && (
              <Pagination
                page={page}
                totalPages={Math.ceil(
                  Number(resource.data.total ?? invoiceItems.length) / PAGE_SIZE,
                )}
                totalCount={Number(resource.data.total ?? invoiceItems.length)}
                disabled={resource.loading}
                onPageChange={setPage}
              />
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}
