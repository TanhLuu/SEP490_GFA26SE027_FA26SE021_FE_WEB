import { Link, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory';
import { usePaymentAutoRefresh, financeApi } from '@/features/payment';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Pagination,
  Panel,
  buttonClassName,
  type Column,
} from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import {
  associationInvoicesHref,
  revenuePage,
  revenuePeriod,
  todayInVietnam,
} from '../model/associationRevenueNavigation';

const PAGE_SIZE = 20;
export function AssociationRevenuePanel() {
  const today = todayInVietnam();
  const [search, setSearch] = useSearchParams();
  const { fromDate, toDate, valid } = revenuePeriod(search);
  const page = revenuePage(search.get('page'));
  const setPage = (next: number) => {
    const params = new URLSearchParams(search);
    params.set('page', String(next));
    setSearch(params);
  };
  const setPeriod = (from: string, to: string) => {
    const params = new URLSearchParams(search);
    params.set('fromDate', from);
    params.set('toDate', to);
    params.set('page', '1');
    setSearch(params);
  };
  const report = useResource<Row>(
    valid
      ? (signal) =>
          financeApi.associationRevenue(
            { iamScopeType: 'PLATFORM', fromDate, toDate, page, pageSize: PAGE_SIZE },
            signal,
          )
      : null,
    [valid, fromDate, toDate, page],
  );
  usePaymentAutoRefresh(report.reload, { enabled: valid, busy: report.loading });
  const totals = (report.data?.totals ?? {}) as Row;
  const associations = (report.data?.associations ?? {}) as Row;
  const columns: Column<Row>[] = [
    { header: 'Hiệp hội', cell: (r) => <EntityName kind="tenant" id={text(r, 'tenantId')} /> },
    {
      header: 'Phí hội viên',
      align: 'right',
      cell: (r) => formatMoney(Number(r.membershipRevenue)),
    },
    { header: 'Phí sự kiện', align: 'right', cell: (r) => formatMoney(Number(r.eventRevenue)) },
    {
      header: 'Tổng đã thu',
      align: 'right',
      cell: (r) => <strong>{formatMoney(Number(r.totalRevenue))}</strong>,
    },
    { header: 'Hóa đơn', align: 'right', cell: (r) => Number(r.invoiceCount) },
    {
      header: 'Chi tiết',
      cell: (r) => (
        <Link
          className={buttonClassName('ghost')}
          to={associationInvoicesHref(text(r, 'tenantId'), fromDate, toDate, page)}
        >
          Xem hóa đơn
        </Link>
      ),
    },
  ];
  return (
    <div className="space-y-5">
      <Panel
        title="Tổng thu của hiệp hội"
        description="Chỉ tính hóa đơn đã xác minh thanh toán đủ. Khoản thu nền tảng được thống kê riêng; thời gian theo giờ Việt Nam."
      >
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-body text-fg-secondary">
            Từ ngày
            <input
              className="mt-1 block rounded-lg border border-border bg-surface p-2 text-fg"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPeriod(e.target.value, toDate);
              }}
            />
          </label>
          <label className="text-body text-fg-secondary">
            Đến ngày
            <input
              className="mt-1 block rounded-lg border border-border bg-surface p-2 text-fg"
              type="date"
              value={toDate}
              onChange={(e) => {
                setPeriod(fromDate, e.target.value);
              }}
            />
          </label>
          <Button
            variant="outline"
            onClick={() => {
              setPeriod(today.slice(0, 7) + '-01', today);
            }}
          >
            Tháng này
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setPeriod(today.slice(0, 4) + '-01-01', today);
            }}
          >
            Năm nay
          </Button>
        </div>
        {!valid ? (
          <Alert tone="warning">
            Chọn đủ khoảng ngày hợp lệ; ngày bắt đầu không được sau ngày kết thúc.
          </Alert>
        ) : report.error ? (
          <ErrorBlock error={report.error} onRetry={report.reload} />
        ) : !report.data ? (
          <LoadingBlock />
        ) : (
          <>
            <div className="sa-summary-cards grid gap-4 sm:grid-cols-3">
              {[
                ['Phí hội viên', totals.membershipRevenue],
                ['Phí sự kiện', totals.eventRevenue],
                ['Tổng đã thu', totals.totalRevenue],
              ].map(([label, amount]) => (
                <div key={String(label)} className="rounded-lg bg-subtle p-4">
                  <p className="text-caption text-fg-muted">{String(label)}</p>
                  <p className="text-h3 font-semibold">{formatMoney(Number(amount))}</p>
                </div>
              ))}
            </div>
            <p className="text-body text-fg-secondary">
              {Number(totals.invoiceCount)} hóa đơn đã thanh toán trong kỳ.
            </p>
            {rows(associations.items).length ? (
              <DataTable
                caption="Khoản thu theo hiệp hội"
                columns={columns}
                rows={rows(associations.items)}
                rowKey={(r) => text(r, 'tenantId')}
              />
            ) : (
              <EmptyBlock title="Chưa có khoản thu trong kỳ" />
            )}
            <Pagination
              page={page}
              totalPages={Math.ceil(Number(associations.total ?? 0) / PAGE_SIZE)}
              totalCount={Number(associations.total ?? 0)}
              onPageChange={setPage}
              disabled={report.loading}
            />
          </>
        )}
      </Panel>
    </div>
  );
}
