import { StatusTabs } from '@/shared/ui/SectionTabs';
import type { BillingOverview } from '../components/AssociationBillingSummary';

import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { PayoutAccountCard } from '../components/PayoutAccountCard';
import { InvoiceTable } from '../components/InvoiceTable';
import { useCallback, useState } from 'react';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { rows, type Row } from '@/shared/types/records';
import { EmptyBlock, ErrorBlock, LoadingBlock, PageHeader, Panel, SelectField } from '@/shared/ui';
import { PageControls } from '@/shared/ui/RecordView';

import { invoiceApi } from '../api/paymentApi';
import { billingScope } from '../api/paymentExperience';
import { INVOICE_STATUS_TABS, SOURCE_FILTERS } from '../model/invoicePresentation';

export function BillingCatalogPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  return (
    <div className={`w-full space-y-5${embedded ? '' : ' max-w-4xl'}`}>
      {!embedded ? (
        <PageHeader
          title="Tài khoản nhận tiền"
          description="Thiết lập PayOS để nhận phí gói hội viên và sự kiện từ doanh nghiệp."
        />
      ) : (
        <p className="text-body text-fg-secondary">
          Thiết lập PayOS để nhận phí gói hội viên và sự kiện từ doanh nghiệp.
        </p>
      )}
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
  const [status, setStatus] = useState('');
  const [sourceType, setSourceType] = useState('');
  const query = {
    ...billingScope('TENANT', tenantId),
    tenantId,
    payerType: 'COMPANY',
    sourceType: sourceType || null,
    page,
    pageSize: 20,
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
  return (
    <div className={`w-full space-y-5${embedded ? '' : ' max-w-6xl'}`}>
      {!embedded ? (
        <PageHeader
          title="Hóa đơn & thanh toán"
          description="Theo dõi tiền mua gói hội viên và phí sự kiện của doanh nghiệp."
        />
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusTabs
          label="Trạng thái hóa đơn"
          value={status}
          options={INVOICE_STATUS_TABS}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <div className="flex items-end gap-3">
          <SelectField
            label="Loại khoản thu"
            options={SOURCE_FILTERS}
            value={sourceType}
            onChange={(event) => {
              setSourceType(event.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>
      <Panel
        title="Danh sách hóa đơn"
        description={
          resource.data
            ? `${Number(resource.data.total ?? 0).toLocaleString('vi-VN')} hóa đơn theo bộ lọc`
            : undefined
        }
        flush
      >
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
          <div aria-busy={resource.loading}>
            <InvoiceTable
              invoices={items}
              detailHref={(id) => `/association/billing/invoices/${id}`}
              evaluatedAt={overview.data?.evaluatedAt}
            />
          </div>
        )}
        {resource.data && !resource.error ? (
          <div className="px-5">
            <PageControls
              page={page}
              total={Number(resource.data.total)}
              disabled={resource.loading}
              onPage={setPage}
            />
          </div>
        ) : null}
      </Panel>
      <p className="text-caption text-fg-muted">
        Trạng thái được xác nhận từ hệ thống thanh toán. Phiên thanh toán thất bại hoặc hết hạn
        không có nghĩa hóa đơn đã được thanh toán.
      </p>
    </div>
  );
}
