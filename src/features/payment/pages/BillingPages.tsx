import { FilterSelect, FilterTabs, ListPanel } from '@/shared/ui/ListToolbar';

import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { PayoutAccountCard } from '../components/PayoutAccountCard';
import { InvoiceListFilters } from '../components/InvoiceListFilters';
import { InvoiceTable } from '../components/InvoiceTable';
import { useCallback, useState } from 'react';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { rows, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Pagination,
} from '@/shared/ui';
import { useNameResolver } from '@/features/directory';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { saveBlob } from '@/shared/utils/xlsxWorkbook';
import {
  exportInvoices,
  INVOICE_EXPORT_LIMIT,
  InvoiceExportTooLarge,
} from '../model/invoiceExport';

import { formatVnd } from '@/shared/utils/formatMoney';
import { todayInVietnam } from '@/shared/utils/vietnamDate';
import { invoiceApi } from '../api/paymentApi';
import { billingScope } from '../api/paymentExperience';
import { periodLabel } from '../model/invoicePeriod';
import { INVOICE_STATUS_TABS, SOURCE_FILTERS } from '../model/invoicePresentation';
import { useInvoiceListState } from '../model/useInvoiceListState';

const ALL_TIME = 'Từ trước đến nay';

interface BillingOverview {
  invoiceCount: number;
  paidCount: number;
  overdueCount: number;
  collectedAmount: number;
  /** Event fees the association recorded as paid back outside BizConnect. */
  recordedRefundAmount: number;
  evaluatedAt: string;
  months: { year: number; month: number; amount: number }[];
}

export function BillingCatalogPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  return (
    <div className={`w-full space-y-4${embedded ? '' : ' max-w-4xl'}`}>
      {!embedded ? (
        <PageHeader
          title="Tài khoản nhận tiền"
          description="Thiết lập PayOS để nhận phí gói hội viên và sự kiện từ doanh nghiệp."
        />
      ) : null}
      {tenantId ? (
        <PayoutAccountCard key={tenantId} tenantId={tenantId} />
      ) : (
        <LoadingBlock rows={2} />
      )}
    </div>
  );
}

export function InvoiceListPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const list = useInvoiceListState();
  const { page, pageSize, status, sourceType, problem } = list;
  const query = {
    ...list.query,
    ...billingScope('TENANT', tenantId),
    tenantId,
    payerType: 'COMPANY',
    sourceType: sourceType || null,
  };
  const resource = useResource<Row>(problem ? null : (signal) => invoiceApi.search(query, signal), [
    query,
    problem,
  ]);
  const overview = useResource<BillingOverview>(
    tenantId
      ? (signal) =>
          invoiceApi.overview<BillingOverview>(
            { ...billingScope('TENANT', tenantId), tenantId },
            signal,
          )
      : null,
    [tenantId],
  );
  const reloadInvoices = resource.reload;
  const reloadOverview = overview.reload;
  const reload = useCallback(() => {
    reloadInvoices();
    reloadOverview();
  }, [reloadInvoices, reloadOverview]);
  usePaymentAutoRefresh(reload, { busy: resource.loading || resource.busy || overview.loading });
  const items = rows(resource.data?.items ?? []);
  const total = Number(resource.data?.total ?? 0);
  const resolveName = useNameResolver();
  const [exportError, setExportError] = useState<string>();
  // Every invoice matching the current filters, not only this page.
  const download = useSubmitAction((signal) =>
    exportInvoices({
      query,
      signal,
      title: 'Hóa đơn thu phí',
      filters: [
        ['Trạng thái', INVOICE_STATUS_TABS.find((tab) => tab.value === status)?.label ?? 'Tất cả'],
        ['Loại khoản thu', SOURCE_FILTERS.find((f) => f.value === sourceType)?.label ?? 'Tất cả'],
        ['Thời gian', periodLabel(list.period)],
        ...(list.search ? [['Từ khóa tìm', list.search] as const] : []),
      ],
      companyName: (companyId) =>
        resolveName ? resolveName('company', companyId) : Promise.resolve(null),
    }),
  );
  async function exportExcel() {
    setExportError(undefined);
    const outcome = await download.run();
    if (outcome.status === 'success') {
      const day = todayInVietnam().replaceAll('-', '');
      saveBlob(outcome.value, `hoa-don-thu-phi-${day}.xlsx`);
    } else if (outcome.status === 'error') {
      setExportError(
        outcome.error instanceof InvoiceExportTooLarge
          ? `Có ${outcome.error.total.toLocaleString('vi-VN')} hóa đơn, vượt giới hạn ${INVOICE_EXPORT_LIMIT.toLocaleString('vi-VN')} dòng mỗi lần xuất. Hãy lọc theo ngày phát hành, trạng thái hoặc loại khoản thu.`
          : 'Chưa xuất được tệp Excel. Vui lòng thử lại.',
      );
    }
  }
  return (
    <div className={`flex w-full flex-col gap-4${embedded ? '' : ' max-w-6xl'}`}>
      {!embedded ? (
        <PageHeader
          title="Hóa đơn & thanh toán"
          description="Theo dõi tiền mua gói hội viên và phí sự kiện của doanh nghiệp."
        />
      ) : null}
      {overview.data ? (
        <section aria-label="Tiền hiệp hội đã thu" className="flex flex-col gap-2">
          <p className="text-[13.5px] text-fg-secondary">
            Các số này không đổi theo bộ lọc bên dưới.
          </p>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {(
              [
                // Billing returns six months, the current one last: the same figure as the home page.
                [
                  'Đã thu tháng này',
                  overview.data.months.at(-1)?.amount ?? 0,
                  'Theo ngày trả tiền, chưa trừ khoản đã ghi nhận hoàn',
                ],
                ['Tổng đã thu', overview.data.collectedAmount, ALL_TIME],
                ['Đã ghi nhận hoàn', overview.data.recordedRefundAmount, ALL_TIME],
                [
                  'Thu sau khi trừ khoản đã ghi nhận hoàn',
                  overview.data.collectedAmount - overview.data.recordedRefundAmount,
                  ALL_TIME,
                ],
              ] as const
            ).map(([label, amount, note]) => (
              <div key={label} className="rounded-lg border border-border bg-surface p-4">
                <dt className="text-caption text-fg-muted">{label}</dt>
                <dd className="text-h3 font-semibold text-fg">{formatVnd(amount)}</dd>
                <dd className="mt-1 text-caption text-fg-muted">{note}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      <ListPanel label="Hóa đơn thu phí">
        <FilterTabs
          label="Trạng thái hóa đơn"
          value={status}
          options={INVOICE_STATUS_TABS.map((option) => [option.value, option.label] as const)}
          onChange={(value) => list.filter({ status: value })}
        />
        <InvoiceListFilters
          state={list}
          placeholder="Tên doanh nghiệp hoặc mã hóa đơn"
          end={
            <Button
              variant="outline"
              loading={download.pending}
              disabled={download.pending || total === 0}
              onClick={() => void exportExcel()}
            >
              <Icon name="document" className="h-4 w-4" />
              Xuất Excel
            </Button>
          }
        >
          <FilterSelect
            label="Loại khoản thu"
            value={sourceType}
            options={SOURCE_FILTERS.map((option) => [option.value, option.label] as const)}
            onChange={(value) => list.filter({ sourceType: value })}
          />
        </InvoiceListFilters>
        {problem ? <Alert tone="warning">{problem}</Alert> : null}
        {resource.data ? (
          <p className="flex flex-wrap gap-x-5 gap-y-1 border-b border-border px-4 py-2.5 text-[13.5px] text-fg-secondary">
            <strong className="font-semibold text-fg">
              {total.toLocaleString('vi-VN')} hóa đơn
            </strong>
            <span>{periodLabel(list.period)}</span>
          </p>
        ) : null}
        {exportError ? <Alert tone="danger">{exportError}</Alert> : null}
        {problem ? null : resource.error ? (
          <ErrorBlock error={resource.error} onRetry={resource.reload} />
        ) : resource.loading && !resource.data ? (
          <LoadingBlock label="Đang tải hóa đơn…" />
        ) : items.length === 0 ? (
          <EmptyBlock
            icon="payments"
            title={list.active ? 'Không có hóa đơn phù hợp' : 'Chưa có hóa đơn'}
            description={
              list.active
                ? 'Thử đổi từ khóa, ngày phát hành hoặc bấm Xóa lọc.'
                : 'Hóa đơn được tạo khi doanh nghiệp mua gói hội viên hoặc đăng ký sự kiện có phí.'
            }
          />
        ) : (
          <div aria-busy={resource.loading} className="min-h-0 flex-1 overflow-auto">
            <InvoiceTable
              invoices={items}
              detailHref={(id) =>
                `/association/billing/invoices/${id}${list.back ? `?${list.back}` : ''}`
              }
              evaluatedAt={overview.data?.evaluatedAt}
            />
          </div>
        )}
        {resource.data && !resource.error ? (
          <div className="border-t border-border">
            <Pagination
              page={page}
              totalPages={Math.ceil(total / pageSize)}
              totalCount={total}
              disabled={resource.loading}
              onPageChange={list.setPage}
              pageSize={pageSize}
              onPageSizeChange={list.setPageSize}
            />
          </div>
        ) : null}
      </ListPanel>
    </div>
  );
}
