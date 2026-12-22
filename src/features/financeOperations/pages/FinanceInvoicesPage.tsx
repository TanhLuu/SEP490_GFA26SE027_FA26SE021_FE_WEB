import { TableRow } from '@/shared/ui/TableRow';
import { memo, useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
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
import {
  ClearFiltersButton,
  FilterSelect,
  LIST_TD,
  LIST_TH,
  ListPanel,
  ListToolbar,
  SearchInput,
  LIST_SCROLL,
} from '@/shared/ui/ListToolbar';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import { AssociationRevenuePanel } from '../components/AssociationRevenuePanel';
import { searchFinanceInvoices } from '../api/financeInvoicesApi';
import { type FinanceInvoice, type FinanceInvoicePage } from '../model/financeContracts';
import { revenuePage } from '../model/associationRevenueNavigation';

const FILTERS = ['search', 'status'] as const;
type Filter = (typeof FILTERS)[number];
const STATUS_OPTIONS = [
  ['', 'Tất cả'],
  ['ISSUED', 'Chưa thanh toán'],
  ['PAID', 'Đã thanh toán'],
  ['DRAFT', 'Bản nháp'],
  ['VOID', 'Đã hủy'],
] as const;
export function FinanceInvoicesPage() {
  const [search] = useSearchParams();
  const tab = search.get('tab');
  // The review queue moved to the association area; old links and notices still land there.
  if (tab === 'payout-requests')
    return <Navigate to="/admin/association-payout-requests" replace />;
  return (
    <ManagementWorkspace
      className="sa-finance-invoices"
      category="Tài chính"
      icon="payments"
      header={
        <PageHeader
          title={
            tab === 'associations'
              ? 'Tổng thu hiệp hội'
              : tab === 'payout-account'
                ? 'Tài khoản nhận tiền'
                : 'Hóa đơn & giao dịch'
          }
        />
      }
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
  const [pageSize, setPageSize] = useState(20);
  const page = revenuePage(search.get('page'));
  const filters = Object.fromEntries(FILTERS.map((key) => [key, search.get(key) ?? ''])) as Record<
    Filter,
    string
  >;
  const query = {
    ...Object.fromEntries(FILTERS.map((key) => [key, filters[key] || undefined])),
    iamScopeType: 'PLATFORM',
    page,
    pageSize,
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
    <div className="flex flex-col gap-4">
      {data.data?.unlinkedTransactions.total ? (
        <Alert tone="warning">
          Có {data.data.unlinkedTransactions.total} giao dịch lịch sử chưa xác định được hóa đơn.
          Chúng không thuộc bộ lọc và không cộng vào tổng thu.
        </Alert>
      ) : null}
      <ListPanel label="Danh sách hóa đơn">
        <InvoiceFilters key={back} filters={filters} onApply={apply} />
        {data.error && !data.data ? (
          <ErrorBlock error={data.error} onRetry={data.reload} />
        ) : !data.data ? (
          <LoadingBlock label="Đang tải hóa đơn…" />
        ) : (
          <>
            <p className="flex flex-wrap gap-x-5 gap-y-1 border-b border-border px-4 py-2.5 text-[13.5px] text-fg-secondary">
              <strong className="font-semibold text-fg">
                {data.data.total.toLocaleString('vi-VN')} hóa đơn
              </strong>
              <span>{data.data.summary.unpaidInvoiceCount} chờ thanh toán</span>
              <span>Đã nhận {formatMoney(data.data.summary.platformReceivedAmount)}</span>
            </p>
            {invoices.length ? (
              <InvoiceRows invoices={invoices} back={back} />
            ) : (
              <EmptyBlock
                icon="payments"
                title="Chưa có hóa đơn phù hợp"
                description="Thử đổi trạng thái hoặc từ khóa tìm kiếm."
              />
            )}
            <div className="px-4">
              <PageControls
                page={page}
                pageSize={pageSize}
                onPageSize={(size) => {
                  setPageSize(size);
                  setSearch((current) => {
                    const params = new URLSearchParams(current);
                    params.delete('page');
                    return params;
                  });
                }}
                total={data.data.total}
                disabled={data.loading}
                onPage={(next) => {
                  const params = new URLSearchParams(search);
                  params.set('page', String(next));
                  setSearch(params);
                }}
              />
            </div>
          </>
        )}
      </ListPanel>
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
  return (
    <form role="search" aria-label="Lọc hóa đơn" onSubmit={submit}>
      <ListToolbar>
        <SearchInput
          label="Tìm hóa đơn"
          placeholder="Tên hiệp hội, mã hóa đơn, đơn PayOS hoặc giao dịch"
          value={text}
          maxLength={100}
          onChange={setText}
        />
        <FilterSelect
          label="Trạng thái"
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(value) => onApply({ status: value })}
        />
        <Button type="submit" variant="outline">
          Tìm
        </Button>
        {active ? <ClearFiltersButton onClick={() => onApply({ search: '', status: '' })} /> : null}
      </ListToolbar>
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
    <div className={LIST_SCROLL}>
      <table className="w-full min-w-[860px] table-fixed border-collapse text-left">
        <caption className="sr-only">Hóa đơn gói nền tảng</caption>
        <colgroup>
          <col className="w-[24%]" />
          <col />
          <col className="w-[14%]" />
          <col className="w-[18%]" />
          <col className="w-[15%]" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={LIST_TH}>
              Hóa đơn
            </th>
            <th scope="col" className={LIST_TH}>
              Hiệp hội
            </th>
            <th scope="col" className={`${LIST_TH} text-right`}>
              Tổng tiền
            </th>
            <th scope="col" className={LIST_TH}>
              Hạn thanh toán
            </th>
            <th scope="col" className={LIST_TH}>
              Trạng thái
            </th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => {
            const status = invoiceStatus(invoice.status);
            return (
              <TableRow
                key={invoice.invoiceId}
                href={`/admin/finance/invoices/${encodeURIComponent(invoice.invoiceId)}${back ? `?${back}` : ''}`}
              >
                <td className={LIST_TD}>
                  <Link
                    className="block truncate font-semibold text-primary tabular-nums hover:underline"
                    title={invoice.invoiceNumber}
                    to={`/admin/finance/invoices/${encodeURIComponent(invoice.invoiceId)}${back ? `?${back}` : ''}`}
                  >
                    {invoice.invoiceNumber}
                  </Link>
                  <small
                    className="mt-0.5 block truncate text-xs text-fg-secondary"
                    title={invoice.description ?? undefined}
                  >
                    {invoice.description}
                  </small>
                </td>
                <td className={LIST_TD}>
                  <EntityName kind="tenant" id={invoice.tenantId} />
                </td>
                <td className={`${LIST_TD} text-right font-semibold tabular-nums`}>
                  {formatMoney(invoice.totalAmount)}
                  {invoice.paidAmount > 0 ? (
                    <small className="mt-0.5 block text-xs font-normal text-fg-secondary">
                      Đã nhận {formatMoney(invoice.paidAmount)}
                    </small>
                  ) : null}
                </td>
                <td className={`${LIST_TD} text-fg-secondary tabular-nums`}>
                  {formatDateTime(invoice.dueAt) ?? '—'}
                </td>
                <td className={LIST_TD}>
                  <StatusBadge label={status.label} tone={status.tone} />
                </td>
              </TableRow>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
