import { memo, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory';
import { invoiceStatus } from '@/features/platform';
import { PayoutAccountCard, usePaymentAutoRefresh } from '@/features/payment';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  Button,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  StatusBadge,
} from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { PageControls } from '@/shared/ui/RecordView';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import { AssociationRevenuePanel } from '../components/AssociationRevenuePanel';
import { searchFinanceInvoices } from '../api/financeInvoicesApi';
import { type FinanceInvoice, type FinanceInvoicePage } from '../model/financeContracts';
import { revenuePage } from '../model/associationRevenueNavigation';

const FILTERS = ['search', 'status'] as const;
type Filter = (typeof FILTERS)[number];
const STATUS_OPTIONS = [
  ['', 'Mọi trạng thái'],
  ['ISSUED', 'Chưa thanh toán'],
  ['PAID', 'Đã thanh toán'],
  ['DRAFT', 'Bản nháp'],
  ['VOID', 'Đã hủy'],
] as const;
export function FinanceInvoicesPage() {
  const [search, setSearch] = useSearchParams();
  const tab = search.get('tab');
  return (
    <ManagementWorkspace
      className="sa-finance-invoices"
      category="Tài chính"
      icon="payments"
      header={
        <PageHeader
          title="Hóa đơn & thanh toán"
          description="Hóa đơn gói nền tảng mà các hiệp hội thanh toán cho BizConnect. Doanh thu hội phí và phí sự kiện của hiệp hội xem ở mục Tổng thu hiệp hội."
        />
      }
      toolbar={
        <nav aria-label="Nội dung tài chính" className="flex flex-wrap gap-3">
          {(
            [
              [null, 'Hóa đơn & giao dịch'],
              ['associations', 'Tổng thu hiệp hội'],
              ['payout-account', 'Tài khoản nhận tiền'],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={label}
              variant={tab === value || (!value && !tab) ? 'primary' : 'outline'}
              onClick={() => setSearch(value ? { tab: value } : {})}
            >
              {label}
            </Button>
          ))}
        </nav>
      }
      toolbarLabel="Nội dung tài chính"
    >
      {tab === 'payout-account' ? (
        <PayoutAccountCard />
      ) : tab === 'associations' ? (
        <AssociationRevenuePanel />
      ) : (
        <InvoiceList />
      )}
    </ManagementWorkspace>
  );
}

function InvoiceList() {
  const [search, setSearch] = useSearchParams();
  const page = revenuePage(search.get('page'));
  const filters = Object.fromEntries(FILTERS.map((key) => [key, search.get(key) ?? ''])) as Record<
    Filter,
    string
  >;
  const query = {
    ...Object.fromEntries(FILTERS.map((key) => [key, filters[key] || undefined])),
    iamScopeType: 'PLATFORM',
    page,
    pageSize: 20,
    unlinkedPage: 1,
  };
  const data = useResource<FinanceInvoicePage>(
    (signal) => searchFinanceInvoices(query, signal),
    [query],
  );
  // An overview of every invoice: refresh when the SA returns to the tab, never on a timer, so a
  // background re-render cannot interrupt scrolling.
  usePaymentAutoRefresh(data.reload, { busy: data.loading || data.busy, poll: false });
  // A refresh with the same invoices keeps the same rows, so the memoized table does not re-render.
  const items = data.data?.items;
  const itemsKey = JSON.stringify(items ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content, not response identity
  const invoices = useMemo(() => items ?? [], [itemsKey]);
  const back = search.toString();
  const apply = (next: Partial<Record<Filter, string>>) =>
    setSearch(() => {
      const params = new URLSearchParams();
      for (const key of FILTERS) {
        const value = (key in next ? next[key] : filters[key])?.trim();
        if (value) params.set(key, value);
      }
      return params;
    });

  return (
    <div className="sa-invoices">
      <InvoiceFilters key={back} filters={filters} onApply={apply} />
      {data.data?.unlinkedTransactions.total ? (
        <Alert tone="warning">
          Có {data.data.unlinkedTransactions.total} giao dịch lịch sử chưa xác định được hóa đơn.
          Chúng không thuộc bộ lọc và không cộng vào tổng thu.
        </Alert>
      ) : null}
      {data.error && !data.data ? (
        <ErrorBlock error={data.error} onRetry={data.reload} />
      ) : !data.data ? (
        <LoadingBlock label="Đang tải hóa đơn…" />
      ) : (
        <section className="sa-invoices-card" aria-label="Danh sách hóa đơn">
          <header className="sa-invoices-summary">
            <strong>{data.data.total.toLocaleString('vi-VN')} hóa đơn</strong>
            <span>{data.data.summary.unpaidInvoiceCount} chờ thanh toán</span>
            <span>Đã nhận {formatMoney(data.data.summary.platformReceivedAmount)}</span>
          </header>
          {invoices.length ? (
            <InvoiceRows invoices={invoices} back={back} />
          ) : (
            <EmptyBlock
              icon="payments"
              title="Chưa có hóa đơn phù hợp"
              description="Thử đổi trạng thái hoặc từ khóa tìm kiếm."
            />
          )}
          <footer className="sa-invoices-footer">
            <PageControls
              page={page}
              total={data.data.total}
              disabled={data.loading}
              onPage={(next) => {
                const params = new URLSearchParams(search);
                params.set('page', String(next));
                setSearch(params);
              }}
            />
          </footer>
        </section>
      )}
    </div>
  );
}

/** Search applies on submit; status applies at once. */
function InvoiceFilters({
  filters,
  onApply,
}: {
  filters: Record<Filter, string>;
  onApply: (next: Partial<Record<Filter, string>>) => void;
}) {
  const [text, setText] = useState(filters.search);
  const active = FILTERS.some((key) => filters[key]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onApply({ search: text });
  };
  const select = (key: Filter, label: string, options: readonly (readonly [string, string])[]) => (
    <select
      aria-label={label}
      value={filters[key]}
      onChange={(event) => onApply({ [key]: event.target.value })}
    >
      {options.map(([value, name]) => (
        <option key={value} value={value}>
          {name}
        </option>
      ))}
    </select>
  );
  return (
    <form className="sa-invoices-filters" role="search" aria-label="Lọc hóa đơn" onSubmit={submit}>
      <input
        type="search"
        aria-label="Tìm hóa đơn"
        placeholder="Tên hiệp hội, mã hóa đơn, đơn PayOS hoặc giao dịch"
        value={text}
        maxLength={100}
        onChange={(event) => setText(event.target.value)}
      />
      {select('status', 'Trạng thái', STATUS_OPTIONS)}
      <Button type="submit">Tìm</Button>
      {active ? (
        <Button type="button" variant="ghost" onClick={() => onApply({ search: '', status: '' })}>
          Xóa lọc
        </Button>
      ) : null}
    </form>
  );
}

/** Plain table with fixed columns: the platform invoices each association pays. */
const InvoiceRows = memo(function InvoiceRows({
  invoices,
  back,
}: {
  invoices: readonly FinanceInvoice[];
  back: string;
}) {
  return (
    <div className="sa-invoices-scroll">
      <table>
        <colgroup>
          <col className="w-number" />
          <col />
          <col className="w-amount" />
          <col className="w-date" />
          <col className="w-status" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Hóa đơn</th>
            <th scope="col">Hiệp hội</th>
            <th scope="col" className="num">
              Tổng tiền
            </th>
            <th scope="col">Hạn thanh toán</th>
            <th scope="col">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => {
            const status = invoiceStatus(invoice.status);
            return (
              <tr key={invoice.invoiceId}>
                <td>
                  <Link
                    to={`/admin/finance/invoices/${encodeURIComponent(invoice.invoiceId)}${back ? `?${back}` : ''}`}
                  >
                    {invoice.invoiceNumber}
                  </Link>
                  <small>{invoice.description}</small>
                </td>
                <td>
                  <EntityName kind="tenant" id={invoice.tenantId} />
                </td>
                <td className="num">
                  {formatMoney(invoice.totalAmount)}
                  {invoice.paidAmount > 0 ? (
                    <small>Đã nhận {formatMoney(invoice.paidAmount)}</small>
                  ) : null}
                </td>
                <td>{formatDateTime(invoice.dueAt) ?? '—'}</td>
                <td>
                  <StatusBadge label={status.label} tone={status.tone} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
