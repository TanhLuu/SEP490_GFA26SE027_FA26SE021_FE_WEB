import { TableRow } from '@/shared/ui/TableRow';
import { memo, useMemo } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory';
import {
  INVOICE_STATUS_TABS,
  InvoiceListFilters,
  PayoutAccountCard,
  invoiceBadge,
  periodLabel,
  useInvoiceListState,
  usePaymentAutoRefresh,
} from '@/features/payment';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  StatusBadge,
  Pagination,
} from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { FilterSelect, LIST_TD, LIST_TH, ListPanel, LIST_SCROLL } from '@/shared/ui/ListToolbar';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatVnd } from '@/shared/utils/formatMoney';
import { shortInvoiceCode } from '@/shared/utils/invoiceCode';
import { AssociationRevenuePanel } from '../components/AssociationRevenuePanel';
import { searchFinanceInvoices } from '../api/financeInvoicesApi';
import { type FinanceInvoice, type FinanceInvoicePage } from '../model/financeContracts';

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
                ? 'Tài khoản nhận tiền của BizConnect'
                : 'Hóa đơn gói nền tảng'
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
  const list = useInvoiceListState();
  const { page, pageSize, problem, back } = list;
  const query = { ...list.query, iamScopeType: 'PLATFORM', unlinkedPage: 1 };
  const data = useResource<FinanceInvoicePage>(
    problem ? null : (signal) => searchFinanceInvoices(query, signal),
    [query, problem],
  );
  // An overview of every invoice: refresh when the SA returns to the tab, never on a timer, so a
  // background re-render cannot interrupt scrolling.
  usePaymentAutoRefresh(data.reload, { busy: data.loading || data.busy, poll: false });
  // A refresh with the same invoices keeps the same rows, so the memoized table does not re-render.
  const items = data.data?.items;
  const itemsKey = JSON.stringify(items ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content, not response identity
  const invoices = useMemo(() => items ?? [], [itemsKey]);

  return (
    <div className="flex flex-col gap-4">
      {data.data?.unlinkedTransactions.total ? (
        <Alert tone="warning">
          Có {data.data.unlinkedTransactions.total} giao dịch lịch sử chưa xác định được hóa đơn.
          Chúng không thuộc bộ lọc và không cộng vào tổng thu.
        </Alert>
      ) : null}
      <ListPanel label="Danh sách hóa đơn">
        <InvoiceListFilters
          state={list}
          placeholder="Tên hiệp hội, mã hóa đơn, đơn PayOS hoặc giao dịch"
        >
          <FilterSelect
            label="Trạng thái"
            value={list.status}
            options={INVOICE_STATUS_TABS.map((option) => [option.value, option.label] as const)}
            onChange={(status) => list.filter({ status })}
          />
        </InvoiceListFilters>
        {problem ? (
          <Alert tone="warning">{problem}</Alert>
        ) : data.error && !data.data ? (
          <ErrorBlock error={data.error} onRetry={data.reload} />
        ) : !data.data ? (
          <LoadingBlock label="Đang tải hóa đơn…" />
        ) : (
          <>
            <p className="flex flex-wrap gap-x-5 gap-y-1 border-b border-border px-4 py-2.5 text-[13.5px] text-fg-secondary">
              <strong className="font-semibold text-fg">
                {data.data.total.toLocaleString('vi-VN')} hóa đơn
              </strong>
              <span>{periodLabel(list.period)}</span>
              <span>{data.data.summary.unpaidInvoiceCount} chưa trả tiền (gồm quá hạn)</span>
              <span>
                Đã nhận từ các hóa đơn này: {formatVnd(data.data.summary.platformReceivedAmount)}
              </span>
            </p>
            {invoices.length ? (
              <InvoiceRows invoices={invoices} back={back} />
            ) : (
              <EmptyBlock
                icon="payments"
                title="Chưa có hóa đơn phù hợp"
                description="Thử đổi từ khóa, ngày phát hành, trạng thái hoặc bấm Xóa lọc."
              />
            )}
            <Pagination
              page={page}
              totalPages={Math.ceil(data.data.total / pageSize)}
              totalCount={data.data.total}
              disabled={data.loading}
              onPageChange={list.setPage}
              pageSize={pageSize}
              onPageSizeChange={list.setPageSize}
            />
          </>
        )}
      </ListPanel>
    </div>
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
      <table className="stack-table w-full min-w-[980px] table-fixed border-collapse text-left">
        <caption className="sr-only">Hóa đơn gói nền tảng</caption>
        <colgroup>
          <col className="w-[23%]" />
          <col />
          <col className="w-[12.5%]" />
          <col className="w-[16.5%]" />
          <col className="w-[16.5%]" />
          <col className="w-[14%]" />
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
              Phát hành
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
            const status = invoiceBadge(invoice);
            return (
              <TableRow
                key={invoice.invoiceId}
                href={`/admin/finance/invoices/${encodeURIComponent(invoice.invoiceId)}${back ? `?${back}` : ''}`}
              >
                <td data-label="Hóa đơn" className={LIST_TD}>
                  <Link
                    className="block truncate font-semibold text-primary tabular-nums hover:underline"
                    title={invoice.invoiceNumber}
                    to={`/admin/finance/invoices/${encodeURIComponent(invoice.invoiceId)}${back ? `?${back}` : ''}`}
                  >
                    {shortInvoiceCode(invoice.invoiceNumber)}
                  </Link>
                  <small
                    className="mt-0.5 block truncate text-xs text-fg-secondary"
                    title={invoice.description ?? undefined}
                  >
                    {invoice.description}
                  </small>
                </td>
                <td data-label="Hiệp hội" className={LIST_TD}>
                  <EntityName kind="tenant" id={invoice.tenantId} />
                </td>
                <td
                  data-label="Tổng tiền"
                  className={`${LIST_TD} text-right font-semibold tabular-nums`}
                >
                  {formatVnd(invoice.totalAmount)}
                  {invoice.paidAmount > 0 ? (
                    <small className="mt-0.5 block text-xs font-normal text-fg-secondary">
                      Đã nhận {formatVnd(invoice.paidAmount)}
                    </small>
                  ) : null}
                </td>
                <td data-label="Phát hành" className={`${LIST_TD} text-fg-secondary tabular-nums`}>
                  {formatDateTime(invoice.issuedAt) ?? '—'}
                </td>
                <td
                  data-label="Hạn thanh toán"
                  className={`${LIST_TD} text-fg-secondary tabular-nums`}
                >
                  {formatDateTime(invoice.dueAt) ?? '—'}
                </td>
                <td data-label="Trạng thái" className={LIST_TD}>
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
