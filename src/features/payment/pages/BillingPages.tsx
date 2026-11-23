import { FilterSelect, FilterTabs, ListPanel, ListToolbar } from '@/shared/ui/ListToolbar';
import type { BillingOverview } from '../components/AssociationBillingSummary';

import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { PayoutAccountCard } from '../components/PayoutAccountCard';
import { InvoiceTable } from '../components/InvoiceTable';
import { useCallback, useState } from 'react';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { rows, type Row } from '@/shared/types/records';
import { EmptyBlock, ErrorBlock, LoadingBlock, PageHeader, Pagination } from '@/shared/ui';

import { invoiceApi } from '../api/paymentApi';
import { billingScope } from '../api/paymentExperience';
import { INVOICE_STATUS_TABS, SOURCE_FILTERS } from '../model/invoicePresentation';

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
        </ListToolbar>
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
