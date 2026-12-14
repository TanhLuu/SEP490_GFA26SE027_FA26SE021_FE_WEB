import { FilterSelect, FilterTabs, ListPanel, ListToolbar } from '@/shared/ui/ListToolbar';

import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { PayoutAccountCard } from '../components/PayoutAccountCard';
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

import { invoiceApi } from '../api/paymentApi';
import { billingScope } from '../api/paymentExperience';
import { INVOICE_STATUS_TABS, SOURCE_FILTERS } from '../model/invoicePresentation';

interface BillingOverview {
  invoiceCount: number;
  paidCount: number;
  overdueCount: number;
  collectedAmount: number;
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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState('');
  const [sourceType, setSourceType] = useState('');
  const query = {
    ...billingScope('TENANT', tenantId),
    tenantId,
    payerType: 'COMPANY',
    sourceType: sourceType || null,
    page,
    pageSize,
    status: status && status !== 'OVERDUE' ? status : null,
    overdueOnly: status === 'OVERDUE' ? 'true' : null,
  };
  const resource = useResource<Row>((signal) => invoiceApi.search(query, signal), [query]);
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
      ],
      companyName: (companyId) =>
        resolveName ? resolveName('company', companyId) : Promise.resolve(null),
    }),
  );
  async function exportExcel() {
    setExportError(undefined);
    const outcome = await download.run();
    if (outcome.status === 'success') {
      const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
      saveBlob(outcome.value, `hoa-don-thu-phi-${day}.xlsx`);
    } else if (outcome.status === 'error') {
      setExportError(
        outcome.error instanceof InvoiceExportTooLarge
          ? `Có ${outcome.error.total.toLocaleString('vi-VN')} hóa đơn, vượt giới hạn ${INVOICE_EXPORT_LIMIT.toLocaleString('vi-VN')} dòng mỗi lần xuất. Hãy lọc theo trạng thái hoặc loại khoản thu.`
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
      <ListPanel label="Hóa đơn thu phí">
        <FilterTabs
          label="Trạng thái hóa đơn"
          value={status}
          options={INVOICE_STATUS_TABS.map((option) => [option.value, option.label] as const)}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <ListToolbar>
          <FilterSelect
            label="Loại khoản thu"
            value={sourceType}
            options={SOURCE_FILTERS.map((option) => [option.value, option.label] as const)}
            onChange={(value) => {
              setSourceType(value);
              setPage(1);
            }}
          />
          <p className="text-[13px] text-fg-secondary">
            Trạng thái lấy từ hệ thống thanh toán; phiên thất bại hoặc hết hạn không có nghĩa đã
            trả.
          </p>
          <div className="ml-auto">
            <Button
              variant="outline"
              loading={download.pending}
              disabled={download.pending || total === 0}
              onClick={() => void exportExcel()}
            >
              <Icon name="document" className="h-4 w-4" />
              Xuất Excel
            </Button>
          </div>
        </ListToolbar>
        {exportError ? <Alert tone="danger">{exportError}</Alert> : null}
        {resource.error ? (
          <ErrorBlock error={resource.error} onRetry={resource.reload} />
        ) : resource.loading && !resource.data ? (
          <LoadingBlock label="Đang tải hóa đơn…" />
        ) : items.length === 0 ? (
          <EmptyBlock
            icon="payments"
            title="Chưa có hóa đơn"
            description="Hóa đơn được tạo khi doanh nghiệp mua gói hội viên hoặc đăng ký sự kiện có phí."
          />
        ) : (
          <div aria-busy={resource.loading} className="min-h-0 flex-1 overflow-auto">
            <InvoiceTable
              invoices={items}
              detailHref={(id) => `/association/billing/invoices/${id}`}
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
              onPageChange={setPage}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        ) : null}
      </ListPanel>
    </div>
  );
}
