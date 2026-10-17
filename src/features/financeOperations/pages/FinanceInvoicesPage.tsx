import { useState, useMemo } from 'react';
import { Link } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { invoiceStatus, invoiceStatusOptions } from '@/features/platform/model/billingLabels';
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
import { formatMoney } from '@/shared/utils/formatMoney';
import { BILLING_API } from '@/features/payment/model/paymentExperience';

const PAGE_SIZE = 20;

const STATUS_FILTERS = [{ value: '', label: 'Tất cả trạng thái' }, ...invoiceStatusOptions];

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

  const invoiceRows = rows(resource.data?.items ?? []);
  const totalCount = Number(resource.data?.total ?? invoiceRows.length);
  const paidCount = invoiceRows.filter((r) => text(r, 'status') === 'PAID').length;
  const pendingCount = invoiceRows.filter((r) => text(r, 'status') === 'ISSUED' || text(r, 'status') === 'PENDING').length;
  const overdueCount = invoiceRows.filter((r) => text(r, 'status') === 'OVERDUE' || text(r, 'status') === 'FAILED').length;

  return (
    <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto">
      <PageHeader
        title="Hóa đơn & thanh toán"
        description="Quản lý các hóa đơn gói dịch vụ nền tảng xuất cho Hiệp hội. Theo dõi lịch sử giao dịch, khoản thu và biên nhận điện tử."
      />

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">Tổng hóa đơn</p>
          <p className="mt-2 text-2xl font-bold text-fg">
            {!resource.data ? '—' : totalCount}
          </p>
          <span className="text-xs text-fg-muted">Hóa đơn nền tảng</span>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-medium text-amber-600 uppercase tracking-wider">Chờ thanh toán</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {!resource.data ? '—' : pendingCount}
          </p>
          <span className="text-xs text-fg-muted">Chưa thanh toán</span>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-medium text-emerald-600 uppercase tracking-wider">Đã thanh toán</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {!resource.data ? '—' : paidCount}
          </p>
          <span className="text-xs text-fg-muted">Thành công</span>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
          <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">Quá hạn / Lỗi</p>
          <p className="mt-2 text-2xl font-bold text-fg-secondary">
            {!resource.data ? '—' : overdueCount}
          </p>
          <span className="text-xs text-fg-muted">Cần xử lý</span>
        </div>
      </div>

      {/* Clean Single-Row Filter */}
      <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-md">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-fg-muted">
              <Icon name="search" className="h-4 w-4" />
            </span>
            <input
              type="text"
              placeholder="Tìm theo số hóa đơn..."
              value={searchInvoice}
              onChange={(e) => setSearchInvoice(e.target.value)}
              className="w-full min-h-10 rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition-colors"
            />
          </div>

          <div className="flex w-full sm:w-auto items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition"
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
      </div>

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
