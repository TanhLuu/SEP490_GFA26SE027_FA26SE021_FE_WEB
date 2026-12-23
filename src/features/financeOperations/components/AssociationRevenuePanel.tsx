import { useSearchParams } from 'react-router';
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
  type Column,
} from '@/shared/ui';
import { ListPanel } from '@/shared/ui/ListToolbar';
import { formatVnd } from '@/shared/utils/formatMoney';
import { pageParam } from '@/shared/utils/pageParam';
import { todayInVietnam } from '@/shared/utils/vietnamDate';
import { revenuePeriod } from '../model/associationRevenueNavigation';

const PAGE_SIZE = 20;
export function AssociationRevenuePanel() {
  const today = todayInVietnam();
  const [search, setSearch] = useSearchParams();
  const { fromDate, toDate, valid } = revenuePeriod(search);
  const page = pageParam(search.get('page'));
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
      cell: (r) => formatVnd(Number(r.membershipRevenue)),
    },
    { header: 'Phí sự kiện', align: 'right', cell: (r) => formatVnd(Number(r.eventRevenue)) },
    {
      header: 'Tổng đã thu',
      align: 'right',
      cell: (r) => <strong>{formatVnd(Number(r.totalRevenue))}</strong>,
    },
    {
      header: 'Đã ghi nhận hoàn',
      align: 'right',
      cell: (r) => formatVnd(Number(r.recordedRefunds)),
    },
    {
      header: 'Thu sau khi trừ hoàn',
      align: 'right',
      cell: (r) => <strong>{formatVnd(Number(r.revenueAfterRefunds))}</strong>,
    },
    { header: 'Hóa đơn', align: 'right', cell: (r) => Number(r.invoiceCount) },
  ];
  return (
    <div className="flex flex-col gap-4">
      <Panel
        title="Tổng thu của hiệp hội"
        description="Chỉ tính hóa đơn đã xác minh thanh toán đủ. Khoản đã ghi nhận hoàn là phí sự kiện hiệp hội tự chuyển trả bên ngoài, tính theo hóa đơn trong kỳ. Khoản thu nền tảng được thống kê riêng; thời gian theo giờ Việt Nam."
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
          <div className="sa-summary-cards grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ['Phí hội viên', totals.membershipRevenue],
              ['Phí sự kiện', totals.eventRevenue],
              ['Tổng đã thu', totals.totalRevenue],
              ['Đã ghi nhận hoàn', totals.recordedRefunds],
              ['Thu sau khi trừ khoản đã ghi nhận hoàn', totals.revenueAfterRefunds],
            ].map(([label, amount]) => (
              <div key={String(label)} className="rounded-lg bg-subtle p-4">
                <p className="text-caption text-fg-muted">{String(label)}</p>
                <p className="text-h3 font-semibold">{formatVnd(Number(amount))}</p>
              </div>
            ))}
          </div>
        )}
      </Panel>
      {report.data ? (
        <ListPanel label="Khoản thu theo hiệp hội">
          <p className="border-b border-border px-4 py-2.5 text-body text-fg-secondary">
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
          <div className="px-4 py-3">
            <Pagination
              page={page}
              totalPages={Math.ceil(Number(associations.total ?? 0) / PAGE_SIZE)}
              totalCount={Number(associations.total ?? 0)}
              onPageChange={setPage}
              disabled={report.loading}
            />
          </div>
        </ListPanel>
      ) : null}
    </div>
  );
}
