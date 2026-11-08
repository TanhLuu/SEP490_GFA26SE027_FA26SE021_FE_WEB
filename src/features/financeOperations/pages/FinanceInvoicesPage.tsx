import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { EntityName } from '@/features/directory';
import { invoiceStatus, invoiceStatusOptions } from '@/features/platform';
import { useResource } from '@/shared/hooks/useResource';
import { financeApi, usePaymentAutoRefresh } from '@/features/payment';
import {
  Alert,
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
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { AssociationRevenuePanel } from '../components/AssociationRevenuePanel';
import { FinanceTenantFilter } from '../components/FinanceTenantFilter';
import {
  financeSourceName,
  financeTransactionStatus,
  type FinanceInvoicePage,
  type FinanceInvoiceRow,
} from '../model/financeContracts';
import { revenuePage } from '../model/associationRevenueNavigation';

const inputClass = 'block min-h-10 w-full rounded-lg border border-border bg-surface px-3 py-2';
const keys = [
  'tenantId',
  'sourceType',
  'status',
  'search',
  'fromDate',
  'toDate',
  'dateField',
] as const;
type FilterKey = (typeof keys)[number];

export function FinanceInvoicesPage() {
  const [search, setSearch] = useSearchParams();
  const report = search.get('tab') === 'associations';
  return (
    <ManagementWorkspace
      className="sa-finance-invoices"
      category="Tài chính"
      icon="payments"
      header={
        <PageHeader
          title="Hóa đơn & thanh toán"
          description="Mỗi khoản phải thu có một hồ sơ: hóa đơn, các lần thanh toán, giao dịch đã ghi nhận và biên nhận."
        />
      }
      toolbar={
        <nav aria-label="Nội dung tài chính" className="flex flex-wrap gap-3">
          <Button variant={report ? 'outline' : 'primary'} onClick={() => setSearch({})}>
            Hóa đơn & giao dịch
          </Button>
          <Button
            variant={report ? 'primary' : 'outline'}
            onClick={() => setSearch({ tab: 'associations' })}
          >
            Tổng thu hiệp hội
          </Button>
        </nav>
      }
      toolbarLabel="Nội dung tài chính"
    >
      {report ? <AssociationRevenuePanel /> : <InvoiceList key={search.toString()} />}
    </ManagementWorkspace>
  );
}

function InvoiceList() {
  const [search, setSearch] = useSearchParams();
  const page = revenuePage(search.get('page'));
  const [draft, setDraft] = useState<Record<FilterKey, string>>(
    () =>
      Object.fromEntries(
        keys.map((key) => [key, search.get(key) ?? (key === 'dateField' ? 'CREATED' : '')]),
      ) as Record<FilterKey, string>,
  );
  const [error, setError] = useState('');
  const query = Object.fromEntries(keys.map((key) => [key, search.get(key) || undefined]));
  const filters = {
    ...query,
    iamScopeType: 'PLATFORM',
    page,
    pageSize: 20,
    unlinkedPage: revenuePage(search.get('unlinkedPage')),
  };
  const data = useResource<FinanceInvoicePage>(
    (signal) => financeApi.invoices<FinanceInvoicePage>(filters, signal),
    [filters],
  );
  usePaymentAutoRefresh(data.reload, { busy: data.loading || data.busy });
  const change = (key: FilterKey, value: string) => setDraft((old) => ({ ...old, [key]: value }));
  const apply = (event: FormEvent) => {
    event.preventDefault();
    if (
      Boolean(draft.fromDate) !== Boolean(draft.toDate) ||
      (draft.fromDate &&
        (draft.fromDate > draft.toDate ||
          Date.parse(draft.toDate) - Date.parse(draft.fromDate) >= 366 * 86400000))
    ) {
      setError('Chọn đủ ngày bắt đầu và kết thúc, tối đa 366 ngày.');
      return;
    }
    setError('');
    setSearch(
      Object.fromEntries(
        keys.filter((key) => draft[key].trim()).map((key) => [key, draft[key].trim()]),
      ),
    );
  };
  const detailLink = (id: string) =>
    `/admin/finance/invoices/${encodeURIComponent(id)}${search.size ? '?' + search.toString() : ''}`;
  const columns: Column<FinanceInvoiceRow>[] = [
    {
      header: 'Hóa đơn',
      cell: ({ invoice, createdAt }) => (
        <div>
          <Link className="font-semibold text-primary" to={detailLink(invoice.invoiceId)}>
            {invoice.invoiceNumber}
          </Link>
          <p className="text-caption text-fg-muted">{formatDateTime(createdAt)}</p>
        </div>
      ),
    },
    {
      header: 'Khoản thu / Bên nhận',
      cell: ({ invoice }) => (
        <div>
          <p className="font-medium">{financeSourceName(invoice.sourceType)}</p>
          <p className="text-caption text-fg-muted">
            {invoice.payeeType === 'PLATFORM' ? (
              'Nền tảng nhận tiền'
            ) : (
              <EntityName kind="tenant" id={invoice.tenantId} />
            )}
          </p>
        </div>
      ),
    },
    {
      header: 'Bên trả',
      cell: ({ invoice }) => (
        <span className="whitespace-nowrap">
          <EntityName
            kind={invoice.payerType === 'COMPANY' ? 'company' : 'tenant'}
            id={invoice.payerId}
          />
        </span>
      ),
    },
    {
      header: 'Số tiền',
      align: 'right',
      cell: (item) => (
        <div>
          <strong>{formatMoney(item.invoice.totalAmount)}</strong>
          <p className="text-caption text-fg-muted">
            Đã trả: {formatMoney(item.invoice.paidAmount)}
          </p>
          <p className="text-caption">Còn thu: {formatMoney(item.remainingAmount)}</p>
        </div>
      ),
    },
    {
      header: 'Tình trạng',
      cell: (item) => (
        <div className="space-y-1">
          <StatusBadge {...invoiceStatus(item.invoice.status)} />
          <p className="text-caption text-fg-muted">
            {item.attemptCount} lần thanh toán · {item.verifiedTransactionCount} giao dịch xác minh
          </p>
        </div>
      ),
    },
    {
      header: 'Chi tiết',
      cell: ({ invoice }) => (
        <Link
          className="font-medium text-primary"
          to={detailLink(invoice.invoiceId)}
          aria-label={`Xem chi tiết ${invoice.invoiceNumber}`}
        >
          Xem hồ sơ
        </Link>
      ),
    },
  ];
  const summary = data.data?.summary;
  return (
    <div className="space-y-5">
      {data.data?.unlinkedTransactions.total ? (
        <Panel title="Giao dịch chưa liên kết hóa đơn">
          <Alert tone="warning">
            Có {data.data.unlinkedTransactions.total} giao dịch lịch sử chưa xác định được hóa đơn.
            Danh sách ngoại lệ này lấy toàn hệ thống, không áp dụng bộ lọc hóa đơn và không cộng vào
            tổng thu bên dưới.
          </Alert>
          <DataTable
            caption="Giao dịch chưa liên kết"
            rows={data.data.unlinkedTransactions.items}
            rowKey={(r) => r.paymentTransactionId}
            columns={[
              {
                header: 'Mã giao dịch',
                cell: (r) => r.providerTransactionId ?? r.paymentTransactionId,
              },
              { header: 'Thời điểm', cell: (r) => formatDateTime(r.occurredAt ?? r.createdAt) },
              { header: 'Số tiền', align: 'right', cell: (r) => formatMoney(r.amount) },
              {
                header: 'Trạng thái',
                cell: (r) => <StatusBadge {...financeTransactionStatus(r)} />,
              },
            ]}
          />
          <Pagination
            page={data.data.unlinkedTransactions.pageNumber}
            totalPages={Math.ceil(
              data.data.unlinkedTransactions.total / data.data.unlinkedTransactions.pageSize,
            )}
            totalCount={data.data.unlinkedTransactions.total}
            displayedCount={data.data.unlinkedTransactions.items.length}
            disabled={data.loading}
            onPageChange={(next) => {
              const q = new URLSearchParams(search);
              q.set('unlinkedPage', String(next));
              setSearch(q);
            }}
          />
        </Panel>
      ) : null}
      {summary ? (
        <section
          aria-label="Tổng hợp tài chính"
          className="sa-summary-cards grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {[
            [
              'Hóa đơn',
              String(summary.invoiceCount),
              `${summary.unpaidInvoiceCount} chờ thanh toán · ${summary.paidInvoiceCount} đã thanh toán`,
            ],
            [
              'Còn phải thu',
              formatMoney(summary.remainingAmount),
              'Các hóa đơn đã phát hành, chưa hủy',
            ],
            [
              'Nền tảng đã nhận',
              formatMoney(summary.platformReceivedAmount),
              'Khoản thanh toán gói nền tảng',
            ],
            [
              'Hiệp hội đã nhận',
              formatMoney(summary.associationReceivedAmount),
              'Hội phí và phí sự kiện',
            ],
          ].map(([label, value, caption]) => (
            <div key={label} className="rounded-xl border border-border bg-surface p-4">
              <p className="text-sm text-fg-muted">{label}</p>
              <p className="mt-2 text-xl font-semibold">{value}</p>
              <p className="mt-1 text-caption text-fg-muted">{caption}</p>
            </div>
          ))}
        </section>
      ) : null}
      <div className="sa-filter-results">
        <div className="sa-filter-section">
          <Panel>
            <form onSubmit={apply} className="sa-invoice-search-form" aria-label="Bộ lọc hóa đơn">
              <div className="sa-invoice-search-row">
                <label className="space-y-1 text-sm">
                  Tìm hóa đơn
                  <input
                    className={inputClass}
                    placeholder="Mã hóa đơn, đơn PayOS hoặc giao dịch"
                    value={draft.search}
                    maxLength={100}
                    onChange={(e) => change('search', e.target.value)}
                  />
                </label>
                <label className="space-y-1 text-sm">
                  Trạng thái
                  <select
                    className={inputClass}
                    aria-label="Trạng thái"
                    value={draft.status}
                    onChange={(e) => {
                      const value = e.target.value;
                      change('status', value);
                      setSearch((current) => {
                        const next = new URLSearchParams(current);
                        if (value) next.set('status', value);
                        else next.delete('status');
                        next.delete('page');
                        return next;
                      });
                    }}
                  >
                    <option value="">Tất cả trạng thái</option>
                    {invoiceStatusOptions.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="sa-invoice-search-actions">
                  <Button
                    variant="outline"
                    type="button"
                    onClick={() => {
                      setDraft({
                        tenantId: '',
                        sourceType: '',
                        status: '',
                        search: '',
                        fromDate: '',
                        toDate: '',
                        dateField: 'CREATED',
                      });
                      setError('');
                      setSearch({});
                    }}
                  >
                    Xóa bộ lọc
                  </Button>
                </div>
              </div>
              <details
                className="sa-invoice-extra-filters"
                open={Boolean(
                  draft.tenantId ||
                  draft.sourceType ||
                  draft.fromDate ||
                  draft.toDate ||
                  draft.dateField !== 'CREATED',
                )}
              >
                <summary>
                  <Icon name="chevron" className="h-4 w-4" />
                  Lọc thêm
                  <span className="text-caption text-fg-muted">
                    Hiệp hội, loại khoản thu, thời gian
                  </span>
                </summary>
                <div className="sa-invoice-extra-fields">
                  <FinanceTenantFilter
                    value={draft.tenantId}
                    onChange={(v) => change('tenantId', v)}
                  />
                  <label className="space-y-1 text-sm">
                    Loại khoản thu
                    <select
                      className={inputClass}
                      aria-label="Loại khoản thu"
                      value={draft.sourceType}
                      onChange={(e) => change('sourceType', e.target.value)}
                    >
                      <option value="">Tất cả khoản thu</option>
                      {['PLATFORM_SUBSCRIPTION', 'MEMBERSHIP_FEE', 'EVENT_FEE'].map((s) => (
                        <option key={s} value={s}>
                          {financeSourceName(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm">
                    Lọc thời gian theo
                    <select
                      className={inputClass}
                      aria-label="Lọc thời gian theo"
                      value={draft.dateField}
                      onChange={(e) => change('dateField', e.target.value)}
                    >
                      <option value="CREATED">Ngày tạo hóa đơn</option>
                      <option value="PAID">Ngày thanh toán đủ</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-sm">
                    Từ ngày
                    <input
                      className={inputClass}
                      type="date"
                      value={draft.fromDate}
                      onChange={(e) => change('fromDate', e.target.value)}
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    Đến hết ngày
                    <input
                      className={inputClass}
                      type="date"
                      value={draft.toDate}
                      onChange={(e) => change('toDate', e.target.value)}
                    />
                  </label>
                </div>
                <p className="mt-3 text-caption text-fg-muted">
                  Không chọn ngày sẽ lấy toàn bộ lịch sử. Khoảng ngày tính theo giờ Việt Nam. Tổng
                  hợp áp dụng cho toàn bộ kết quả lọc.
                </p>
              </details>
            </form>
            {error ? <Alert tone="danger">{error}</Alert> : null}
          </Panel>
        </div>
        <div className="sa-results-section">
          {data.error ? (
            <ErrorBlock error={data.error} onRetry={data.reload} />
          ) : !data.data ? (
            <LoadingBlock label="Đang tải hồ sơ thanh toán..." />
          ) : (
            <Panel title="Hóa đơn và tình trạng thanh toán">
              {data.data.items.length ? (
                <DataTable
                  caption="Hóa đơn và thanh toán"
                  columns={columns}
                  rows={data.data.items}
                  rowKey={(r) => r.invoice.invoiceId}
                />
              ) : (
                <EmptyBlock
                  title="Chưa có hóa đơn phù hợp"
                  description="Thử thay đổi hiệp hội, loại khoản thu hoặc khoảng thời gian."
                />
              )}
              <Pagination
                page={page}
                totalPages={Math.ceil(data.data.total / 20)}
                totalCount={data.data.total}
                displayedCount={data.data.items.length}
                disabled={data.loading}
                onPageChange={(next) => {
                  const q = new URLSearchParams(search);
                  q.set('page', String(next));
                  setSearch(q);
                }}
              />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
