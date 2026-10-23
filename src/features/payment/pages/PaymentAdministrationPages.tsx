import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { platformApi } from '@/features/platform/api/platformApi';
import type { TenantSummary } from '@/features/platform/model/contracts';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { Alert, Button, DataTable, PageHeader, Panel, type Column } from '@/shared/ui';
import { PageControls, ResourceFeedback } from '@/shared/ui/RecordView';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';

interface ReportPage<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  total: number;
}
export interface TransactionLogRow {
  paymentTransactionId: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  tenantId: string | null;
  sourceType: string | null;
  transactionType: string;
  status: string;
  amount: number;
  occurredAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
}
const sources = [
  { value: 'PLATFORM_SUBSCRIPTION', label: 'Gói nền tảng' },
  { value: 'MEMBERSHIP_FEE', label: 'Phí gói hội viên' },
  { value: 'EVENT_FEE', label: 'Phí sự kiện' },
];
const statuses = [
  { value: 'PENDING', label: 'Đang chờ' },
  { value: 'SUCCEEDED', label: 'Thành công' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'REVERSED', label: 'Đã đảo giao dịch' },
];
const inputClass =
  'min-h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-fg focus-visible:outline-primary';
const money = (amount: number) => `${formatMoney(amount)} ₫`;
const sourceName = (value: string | null) =>
  sources.find((x) => x.value === value)?.label ?? 'Chưa liên kết hóa đơn';

async function loadTenants(signal: AbortSignal) {
  const result: TenantSummary[] = [];
  for (let page = 1; page <= 100; page++) {
    const data = await platformApi.adminTenants({ page, pageSize: 100 }, signal);
    result.push(...data.items);
    if (page >= data.totalPages || data.items.length === 0) return result;
  }
  throw new Error('Danh sách hiệp hội quá lớn để tải. Vui lòng thu hẹp phạm vi từ trang hiệp hội.');
}
function TenantFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const tenants = useAsyncResource(loadTenants);
  return (
    <label className="space-y-1 text-body">
      Hiệp hội
      <select
        className={inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={tenants.status !== 'success'}
      >
        <option value="">Tất cả hiệp hội</option>
        {(tenants.data ?? []).map((tenant) => (
          <option key={tenant.tenantId} value={tenant.tenantId}>
            {tenant.legalName}
          </option>
        ))}
      </select>
      {tenants.status === 'error' ? (
        <span role="alert">
          Không tải được danh sách hiệp hội.{' '}
          <button type="button" onClick={tenants.reload}>
            Thử lại
          </button>
        </span>
      ) : null}
    </label>
  );
}
interface Filters {
  tenantId: string;
  sourceType: string;
  status: string;
  from: string;
  to: string;
}
const emptyFilters: Filters = { tenantId: '', sourceType: '', status: '', from: '', to: '' };
function dateBoundary(value: string, end = false) {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00+07:00`);
  if (end) date.setDate(date.getDate() + 1);
  return date.toISOString();
}
function ReportNavigation() {
  return (
    <nav aria-label="Tra cứu tài chính" className="flex flex-wrap gap-4 text-primary">
      <Link to="/admin/finance/invoices">Hóa đơn & thanh toán</Link>
      <Link to="/admin/finance/transactions">Nhật ký giao dịch</Link>
    </nav>
  );
}
export function PaymentAdministrationPage() {
  const [draft, setDraft] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [filterError, setFilterError] = useState('');
  const resource = useResource<ReportPage<TransactionLogRow>>(
    '/billing-payment/api/admin/billing/transactions',
    {
      tenantId: filters.tenantId || undefined,
      sourceType: filters.sourceType || undefined,
      status: filters.status || undefined,
      from: dateBoundary(filters.from),
      to: dateBoundary(filters.to, true),
      page,
      pageSize: 20,
    },
  );
  function apply(event: FormEvent) {
    event.preventDefault();
    const to = dateBoundary(draft.to, true) ?? new Date().toISOString();
    const from = dateBoundary(draft.from) ?? new Date(Date.parse(to) - 30 * 86400000).toISOString();
    const range = Date.parse(to) - Date.parse(from);
    if (range <= 0 || range > 366 * 86400000) {
      setFilterError('Chọn khoảng thời gian hợp lệ, tối đa 366 ngày.');
      return;
    }
    setFilterError('');
    setFilters(draft);
    setPage(1);
  }
  const change = (key: keyof Filters, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const title = 'Nhật ký giao dịch';
  const invoiceLink = (id: string) => `/admin/finance/invoices/${id}`;
  const journalColumns: Column<TransactionLogRow>[] = [
    {
      header: 'Thời gian',
      cell: (row) => (
        <>
          <p>{formatDateTime(row.occurredAt ?? row.createdAt)}</p>
          <p className="text-caption text-fg-muted">
            {row.verifiedAt ? `Xác minh: ${formatDateTime(row.verifiedAt)}` : 'Chưa xác minh'}
          </p>
        </>
      ),
    },
    {
      header: 'Hóa đơn / Hiệp hội',
      cell: (row) => (
        <>
          {row.invoiceId ? (
            <Link className="text-primary" to={invoiceLink(row.invoiceId)}>
              {row.invoiceNumber ?? 'Xem hóa đơn'}
            </Link>
          ) : (
            'Chưa liên kết hóa đơn'
          )}
          <p>
            <EntityName kind="tenant" id={row.tenantId} />
          </p>
        </>
      ),
    },
    {
      header: 'Loại',
      cell: (row) => (
        <>
          <p>{sourceName(row.sourceType)}</p>
          <p>{row.transactionType === 'PAYMENT' ? 'Thanh toán' : 'Loại giao dịch khác'}</p>
        </>
      ),
    },
    { header: 'Số tiền', align: 'right', cell: (row) => money(row.amount) },
    {
      header: 'Trạng thái',
      cell: (row) => statuses.find((x) => x.value === row.status)?.label ?? 'Không xác định',
    },
  ];
  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={title}
        description="Tra cứu giao dịch toàn nền tảng. Dữ liệu chưa xác minh không phải bằng chứng thanh toán thành công."
      />
      <ReportNavigation />
      <Panel>
        <form className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={apply}>
          <TenantFilter value={draft.tenantId} onChange={(value) => change('tenantId', value)} />
          <label className="space-y-1 text-body">
            Loại khoản thu
            <select
              className={inputClass}
              value={draft.sourceType}
              onChange={(e) => change('sourceType', e.target.value)}
            >
              <option value="">Tất cả loại</option>
              {sources.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-body">
            Trạng thái
            <select
              className={inputClass}
              value={draft.status}
              onChange={(e) => change('status', e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              {statuses.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-body">
            Từ ngày
            <input
              className={inputClass}
              type="date"
              value={draft.from}
              onChange={(e) => change('from', e.target.value)}
            />
          </label>
          <label className="space-y-1 text-body">
            Đến hết ngày
            <input
              className={inputClass}
              type="date"
              value={draft.to}
              onChange={(e) => change('to', e.target.value)}
            />
          </label>
          <Button type="submit" disabled={resource.loading || resource.busy}>
            Áp dụng bộ lọc
          </Button>
          <p className="text-caption text-fg-muted sm:col-span-2 lg:col-span-3">
            Mặc định hiển thị 30 ngày gần nhất. Mỗi lần tra cứu tối đa 366 ngày; thời gian theo
            thiết bị của bạn.
          </p>
        </form>
      </Panel>
      {filterError ? <Alert tone="danger">{filterError}</Alert> : null}
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <Panel>
          <DataTable
            caption={title}
            columns={journalColumns}
            rows={resource.data.items}
            rowKey={(row) => row.paymentTransactionId}
          />
          {resource.data.items.length === 0 ? (
            <p className="p-4 text-fg-muted">Chưa có dữ liệu trong phạm vi đã chọn.</p>
          ) : null}
          <PageControls
            page={page}
            total={resource.data.total}
            onPage={setPage}
            disabled={resource.loading || resource.busy}
          />
        </Panel>
      ) : null}
    </div>
  );
}
