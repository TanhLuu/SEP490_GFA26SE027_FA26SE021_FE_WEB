import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useResource } from '@/shared/hooks/useResource';
import {
  financeApi,
  INVOICE_STATUS_TABS,
  InvoiceTable,
  PayoutAccountCard,
  usePaymentAutoRefresh,
} from '@/features/payment';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  SelectField,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { StatusTabs } from '@/shared/ui/SectionTabs';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { AssociationRevenuePanel } from '../components/AssociationRevenuePanel';
import { FinanceTenantFilter } from '../components/FinanceTenantFilter';
import {
  financeSourceName,
  financeTransactionStatus,
  type FinanceInvoicePage,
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
const SOURCE_OPTIONS = [
  { value: '', label: 'Tất cả khoản thu' },
  ...['PLATFORM_SUBSCRIPTION', 'MEMBERSHIP_FEE', 'EVENT_FEE'].map((value) => ({
    value,
    label: financeSourceName(value),
  })),
];

export function FinanceInvoicesPage() {
  const [search, setSearch] = useSearchParams();
  const report = search.get('tab') === 'associations';
  const payout = search.get('tab') === 'payout-account';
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
          <Button variant={report || payout ? 'outline' : 'primary'} onClick={() => setSearch({})}>
            Hóa đơn & giao dịch
          </Button>
          <Button
            variant={report ? 'primary' : 'outline'}
            onClick={() => setSearch({ tab: 'associations' })}
          >
            Tổng thu hiệp hội
          </Button>
          <Button
            variant={payout ? 'primary' : 'outline'}
            onClick={() => setSearch({ tab: 'payout-account' })}
          >
            Tài khoản nhận tiền
          </Button>
        </nav>
      }
      toolbarLabel="Nội dung tài chính"
    >
      {payout ? (
        <PayoutAccountCard />
      ) : report ? (
        <AssociationRevenuePanel />
      ) : (
        <InvoiceList key={search.toString()} />
      )}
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
  const setParam = (key: FilterKey, value: string) =>
    setSearch((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      next.delete('page');
      return next;
    });
  const detailLink = (id: string) =>
    `/admin/finance/invoices/${encodeURIComponent(id)}${search.size ? '?' + search.toString() : ''}`;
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <StatusTabs
          label="Trạng thái hóa đơn"
          value={search.get('status') ?? ''}
          options={INVOICE_STATUS_TABS.filter((tab) => tab.value !== 'OVERDUE')}
          onChange={(value) => setParam('status', value)}
        />
        <div className="flex flex-wrap items-end gap-3">
          <FinanceTenantFilter
            value={search.get('tenantId') ?? ''}
            onChange={(value) => setParam('tenantId', value)}
          />
          <SelectField
            label="Loại khoản thu"
            options={SOURCE_OPTIONS}
            value={search.get('sourceType') ?? ''}
            onChange={(event) => setParam('sourceType', event.target.value)}
          />
        </div>
      </div>
      <form
        onSubmit={apply}
        className="flex flex-wrap items-end gap-3"
        aria-label="Tìm hóa đơn và lọc thời gian"
      >
        <label className="min-w-64 flex-1 space-y-1 text-sm">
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
          Lọc thời gian theo
          <select
            className={inputClass}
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
        <Button type="submit">Lọc</Button>
        <Button variant="outline" type="button" onClick={() => setSearch({})}>
          Xóa bộ lọc
        </Button>
      </form>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {data.error ? (
        <ErrorBlock error={data.error} onRetry={data.reload} />
      ) : !data.data ? (
        <LoadingBlock label="Đang tải hóa đơn…" />
      ) : (
        <Panel
          title="Danh sách hóa đơn"
          description={`${data.data.total.toLocaleString('vi-VN')} hóa đơn theo bộ lọc`}
          flush
        >
          {data.data.items.length ? (
            <InvoiceTable
              invoices={data.data.items.map((invoice) => ({ ...invoice }))}
              detailHref={detailLink}
              showPayee
            />
          ) : (
            <EmptyBlock
              icon="payments"
              title="Chưa có hóa đơn phù hợp"
              description="Thử thay đổi hiệp hội, loại khoản thu hoặc khoảng thời gian."
            />
          )}
          <div className="px-5">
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
          </div>
        </Panel>
      )}
      <p className="text-caption text-fg-muted">
        Không chọn ngày sẽ lấy toàn bộ lịch sử; khoảng ngày tính theo giờ Việt Nam. Tổng hợp phía
        trên áp dụng cho toàn bộ kết quả lọc.
      </p>
    </div>
  );
}
