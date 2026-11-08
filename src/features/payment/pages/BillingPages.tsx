import { StatusTabs } from '@/shared/ui/SectionTabs';
import type { BillingOverview } from '../components/AssociationBillingSummary';

import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { paymentConfigurationError, invoiceStatus } from '@/features/platform';
import {
  MerchantConfigurationCard,
  type MerchantChannel,
} from '../components/MerchantConfigurationCard';
import { EntityName } from '@/features/directory';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import {
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  type Column,
} from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { PageControls } from '@/shared/ui/RecordView';

import { invoiceApi, paymentChannelApi } from '../api/paymentApi';
import { billingScope } from '../api/paymentExperience';
import { SOURCE_FILTERS, sourceLabel, remainingAmount } from '../model/invoicePresentation';

export function BillingCatalogPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector = { ...billingScope('TENANT', tenantId), tenantId };
  const channel = useResource<MerchantChannel[]>(
    tenantId ? (signal) => paymentChannelApi.available<MerchantChannel[]>(selector, signal) : null,
    [tenantId],
  );
  const channels = (channel.data ?? []).filter((item) => item.providerCode === 'PAYOS');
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
      {channel.error ? (
        <ErrorBlock
          error={channel.error}
          message={paymentConfigurationError(channel.error)}
          onRetry={channel.reload}
        />
      ) : null}
      {channel.loading && !channel.data ? <LoadingBlock rows={2} /> : null}
      {channels.map((item) => (
        <MerchantConfigurationCard
          key={`${tenantId}-${item.paymentChannelId}`}
          channel={item}
          tenantId={tenantId}
        />
      ))}
      {!channel.loading && !channel.error && channel.data && channels.length === 0 ? (
        <Panel>
          <p>Chưa có kênh PayOS khả dụng. Vui lòng liên hệ quản trị nền tảng.</p>
        </Panel>
      ) : null}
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
  const columns: Column<Row>[] = [
    {
      header: 'Hóa đơn',
      cell: (i) => (
        <div className="space-y-1">
          <Link
            className="font-semibold text-primary hover:underline"
            to={`/association/billing/invoices/${i.invoiceId}`}
          >
            {text(i, 'invoiceNumber')}
          </Link>
          <p className="text-caption text-fg-muted">{sourceLabel(text(i, 'sourceType'))}</p>
        </div>
      ),
    },
    {
      header: 'Doanh nghiệp',
      cell: (i) => (
        <EntityName kind="company" id={text(i, 'payerId')} name={text(i, 'companyName')} />
      ),
    },
    {
      header: 'Tổng tiền',
      align: 'right',
      cell: (i) => (
        <div className="space-y-1">
          <p className="font-semibold">{formatMoney(Number(i.totalAmount))}</p>
          {Number(i.paidAmount) > 0 ? (
            <p className="text-caption text-fg-muted">
              Đã nhận {formatMoney(Number(i.paidAmount))}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      header: 'Phát hành',
      hideOnMobile: true,
      cell: (i) => formatDateTime(text(i, 'issuedAt')) ?? 'Chưa phát hành',
    },
    { header: 'Hạn thanh toán', cell: (i) => formatDateTime(text(i, 'dueAt')) ?? '—' },
    {
      header: 'Trạng thái',
      cell: (i) => (
        <StatusBadge
          {...(text(i, 'status') === 'ISSUED' &&
          remainingAmount(i) > 0 &&
          text(i, 'dueAt') &&
          Date.parse(text(i, 'dueAt')) <
            Date.parse(overview.data?.evaluatedAt ?? new Date().toISOString())
            ? { label: 'Quá hạn', tone: 'danger' as const }
            : invoiceStatus(text(i, 'status')))}
        />
      ),
    },
    {
      header: 'Chi tiết',
      align: 'right',
      cell: (i) => (
        <Link
          className="text-primary hover:underline"
          to={`/association/billing/invoices/${i.invoiceId}`}
          aria-label={`Xem hóa đơn ${text(i, 'invoiceNumber')}`}
        >
          Xem chi tiết
        </Link>
      ),
    },
  ];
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
          options={[
            { value: '', label: 'Tất cả' },
            { value: 'ISSUED', label: 'Chưa thanh toán' },
            { value: 'OVERDUE', label: 'Quá hạn' },
            { value: 'PAID', label: 'Đã thanh toán' },
            { value: 'DRAFT', label: 'Bản nháp' },
            { value: 'VOID', label: 'Đã hủy' },
          ]}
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
            <DataTable
              caption="Hóa đơn của doanh nghiệp"
              columns={columns}
              rows={items}
              rowKey={(i) => text(i, 'invoiceId')}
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
