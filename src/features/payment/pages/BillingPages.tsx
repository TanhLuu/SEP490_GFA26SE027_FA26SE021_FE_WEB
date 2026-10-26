import { ReportSupportProblem } from '@/features/platform/components/ReportSupportProblem';
import { StatusTabs } from '@/shared/ui/SectionTabs';
import {
  AssociationBillingSummary,
  type BillingOverview,
} from '../components/AssociationBillingSummary';
import { InvoicePromotionSummary } from '../components/InvoicePromotionSummary';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import {
  paymentConfigurationError,
  paymentLifecycleError,
} from '../model/paymentConfigurationError';
import {
  MerchantConfigurationCard,
  type MerchantChannel,
} from '../components/MerchantConfigurationCard';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { rows, row, text, version, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  DetailList,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  Timeline,
  type Column,
} from '@/shared/ui';
import { invoiceStatus } from '@/features/platform/model/billingLabels';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import { FinancialRecordDetails } from '../components/FinancialRecords';
import { InvoicePaymentAttempts } from '../components/InvoicePaymentAttempts';
import { BILLING_API, billingScope } from '../model/paymentExperience';

export function BillingCatalogPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector = { ...billingScope('TENANT', tenantId), tenantId };
  const channel = useResource<MerchantChannel[]>(
    tenantId ? `${BILLING_API}/payment-channels/available` : null,
    selector,
  );
  const channels = (channel.data ?? []).filter((item) => item.providerCode === 'PAYOS');
  return (
    <div className="w-full max-w-4xl space-y-5">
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
          onReload={channel.reload}
        />
      ))}
      {!channel.loading && !channel.error && channel.data && channels.length === 0 ? (
        <Panel>
          <p>Chưa có kênh PayOS khả dụng. Vui lòng liên hệ quản trị nền tảng.</p>
          <Button variant="outline" onClick={channel.reload}>
            Tải lại
          </Button>
        </Panel>
      ) : null}
    </div>
  );
}

const SOURCE_FILTERS = [
  { value: '', label: 'Tất cả khoản thu' },
  { value: 'MEMBERSHIP_FEE', label: 'Phí gói hội viên' },
  { value: 'EVENT_FEE', label: 'Phí sự kiện' },
];
function sourceLabel(value: string) {
  return value === 'PLATFORM_SUBSCRIPTION'
    ? 'Gói nền tảng'
    : (SOURCE_FILTERS.find((option) => option.value === value)?.label ?? 'Khoản thanh toán');
}
function remainingAmount(invoice: Row) {
  if (text(invoice, 'status') !== 'ISSUED') return 0;
  return Math.max(0, Number(invoice.totalAmount ?? 0) - Number(invoice.paidAmount ?? 0));
}

export function InvoiceListPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [sourceType, setSourceType] = useState('');
  const resource = useResource<Row>(`${BILLING_API}/invoices`, {
    ...billingScope('TENANT', tenantId),
    tenantId,
    payerType: 'COMPANY',
    sourceType: sourceType || null,
    page,
    pageSize: 20,
    status: status && status !== 'OVERDUE' ? status : null,
    overdueOnly: status === 'OVERDUE' ? 'true' : null,
  });
  const overview = useResource<BillingOverview>(
    tenantId ? `${BILLING_API}/invoices/overview` : null,
    { ...billingScope('TENANT', tenantId), tenantId },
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
    <div className="w-full max-w-6xl space-y-5">
      {!embedded ? (
        <PageHeader
          title="Hóa đơn & thanh toán"
          description="Theo dõi tiền mua gói hội viên và phí sự kiện của doanh nghiệp."
          actions={
            <Button variant="outline" disabled={resource.loading} onClick={resource.reload}>
              Tải lại
            </Button>
          }
        />
      ) : null}
      <AssociationBillingSummary
        data={overview.data}
        loading={overview.loading}
        error={overview.error}
        onRetry={overview.reload}
      />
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
          <Button
            variant="outline"
            disabled={resource.loading || overview.loading}
            onClick={reload}
          >
            Tải lại
          </Button>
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

export function InvoiceDetailPage({ payer = false }: { payer?: boolean }) {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector = { ...billingScope('TENANT', tenantId), tenantId };
  const base = `${BILLING_API}/invoices/${encodeURIComponent(id)}`;
  const invoice = useResource<Row>(base, selector);
  const [page, setPage] = useState(1);
  const transactions = useResource<Row>(`${base}/transactions`, {
    ...selector,
    pageNumber: page,
    pageSize: 20,
  });
  const receipts = useResource<Row[]>(`${base}/receipts`, selector);
  const reloadPayment = () => {
    invoice.reload();
    transactions.reload();
    receipts.reload();
  };
  usePaymentAutoRefresh(reloadPayment, { busy: invoice.loading || invoice.busy });
  const [action, setAction] = useState<'issue' | 'void' | null>(null);
  const i = invoice.data ? row(invoice.data.invoice) : undefined;
  const canIssue = !payer && i?.sourceType !== 'PLATFORM_SUBSCRIPTION' && i?.status === 'DRAFT';
  const canVoid =
    !payer &&
    i?.sourceType !== 'PLATFORM_SUBSCRIPTION' &&
    ['DRAFT', 'ISSUED'].includes(text(i ?? {}, 'status')) &&
    Number(i?.paidAmount) === 0;
  const lineColumns: Column<Row>[] = [
    {
      header: 'Nội dung',
      cell: (line) =>
        text(line, 'descriptionSnapshot').startsWith('Membership Fee for package ') ? (
          <EntityName
            kind="package"
            id={text(line, 'descriptionSnapshot').slice('Membership Fee for package '.length)}
          />
        ) : text(line, 'sourceType') === 'PLATFORM_PLAN_VERSION' ? (
          'Phí gói nền tảng'
        ) : (
          text(line, 'descriptionSnapshot')
        ),
    },
    {
      header: 'Số lượng',
      align: 'right',
      cell: (line) => Number(line.quantity).toLocaleString('vi-VN'),
    },
    { header: 'Đơn giá', align: 'right', cell: (line) => formatMoney(Number(line.unitPrice)) },
    { header: 'Thành tiền', align: 'right', cell: (line) => formatMoney(Number(line.amount)) },
  ];
  return (
    <div className="w-full max-w-6xl space-y-5">
      {payer ? (
        <ReportSupportProblem
          area="association"
          category="PLATFORM_SUBSCRIPTION_PAYMENT"
          relatedId={id}
        />
      ) : null}
      <PageHeader
        title="Chi tiết hóa đơn"
        breadcrumbs={[
          {
            label: payer ? 'Gói đăng ký' : 'Hóa đơn & thanh toán',
            to: payer ? '/association/subscription' : '/association/billing',
          },
          { label: 'Chi tiết' },
        ]}
      />
      {!payer ? (
        <Link className="text-primary hover:underline" to="/association/billing">
          Về Phí & thanh toán
        </Link>
      ) : null}
      {invoice.error ? <ErrorBlock error={invoice.error} onRetry={invoice.reload} /> : null}
      {!invoice.data && invoice.loading ? <LoadingBlock /> : null}
      {i ? (
        <>
          <Panel
            title={text(i, 'invoiceNumber')}
            actions={<StatusBadge {...invoiceStatus(text(i, 'status'))} />}
          >
            <DetailList
              items={[
                {
                  label: 'Bên thanh toán',
                  value: (
                    <EntityName
                      kind={i.payerType === 'TENANT' ? 'tenant' : 'company'}
                      id={text(i, 'payerId')}
                    />
                  ),
                },
                { label: 'Loại khoản thu', value: sourceLabel(text(i, 'sourceType')) },
                {
                  label: 'Ngày phát hành',
                  value: formatDateTime(text(i, 'issuedAt')) ?? 'Chưa phát hành',
                },
              ]}
            />
            <div className="grid gap-4 rounded-lg bg-subtle p-4 sm:grid-cols-3">
              {[
                ['Tổng thanh toán', Number(i.totalAmount)],
                ['Đã xác nhận', Number(i.paidAmount)],
                ['Còn cần thanh toán', remainingAmount(i)],
              ].map(([label, amount]) => (
                <div key={String(label)}>
                  <p className="text-caption text-fg-muted">{label}</p>
                  <p className="mt-1 text-h3 font-semibold text-fg">
                    {formatMoney(Number(amount))}
                  </p>
                </div>
              ))}
            </div>
            <InvoicePromotionSummary invoice={i} />
            {!payer && i.sourceType === 'EVENT_FEE' && i.status === 'ISSUED' ? (
              <Alert>
                Hủy hóa đơn chưa thu tiền sẽ đóng thanh toán PayOS và cập nhật hủy đăng ký tham dự
                đang chờ.
              </Alert>
            ) : null}
            {i.status === 'VOID' ? <Alert>Hóa đơn đã hủy, không cần thanh toán.</Alert> : null}
            {canIssue || canVoid ? (
              <div className="flex flex-wrap gap-3 border-t border-border pt-4">
                {canIssue ? (
                  <Button
                    disabled={!invoice.writable}
                    onClick={() => {
                      setAction('issue');
                    }}
                  >
                    Phát hành hóa đơn
                  </Button>
                ) : null}
                {canVoid ? (
                  <Button
                    variant="danger"
                    disabled={!invoice.writable}
                    onClick={() => {
                      setAction('void');
                    }}
                  >
                    Hủy hóa đơn
                  </Button>
                ) : null}
              </div>
            ) : null}
          </Panel>
          <Panel title="Nội dung thanh toán" flush>
            <DataTable
              caption="Nội dung hóa đơn"
              columns={lineColumns}
              rows={rows(invoice.data?.lines ?? [])}
              rowKey={(line) => text(line, 'invoiceLineId')}
            />
          </Panel>
          <InvoicePaymentAttempts
            onSynchronized={reloadPayment}
            invoiceId={id}
            scopeType="TENANT"
            scopeId={tenantId}
          />
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title="Giao dịch đã ghi nhận">
              <ResourceFeedback {...transactions} />
              {transactions.data && rows(transactions.data.items).length === 0 ? (
                <p className="text-fg-muted">Chưa có giao dịch được ghi nhận.</p>
              ) : null}
              {rows(transactions.data?.items ?? []).map((t) => (
                <div
                  key={text(t, 'paymentTransactionId')}
                  className="space-y-3 rounded-lg border border-border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-h3 font-semibold">{formatMoney(Number(t.amount))}</span>
                    <StatusBadge {...transactionStatus(text(t, 'status'))} />
                  </div>
                  <p className="text-caption text-fg-muted">
                    {t.verifiedAt
                      ? `Xác minh lúc ${formatDateTime(text(t, 'verifiedAt'))}`
                      : 'Chưa xác minh thanh toán'}
                  </p>
                </div>
              ))}
              {transactions.data ? (
                <PageControls
                  page={page}
                  total={Number(transactions.data.total)}
                  disabled={transactions.loading}
                  onPage={setPage}
                />
              ) : null}
            </Panel>
            <Panel title="Biên nhận">
              <ResourceFeedback {...receipts} />
              {receipts.data?.length === 0 ? (
                <p className="text-fg-muted">
                  Chưa có biên nhận. Biên nhận chỉ được phát hành cho giao dịch đã xác minh.
                </p>
              ) : null}
              {receipts.data?.map((r) => (
                <div
                  key={text(r, 'receiptId')}
                  className="space-y-3 rounded-lg border border-border p-4"
                >
                  <p className="font-semibold">{text(r, 'receiptNumber')}</p>
                  <p className="text-caption text-fg-muted">
                    {formatDateTime(text(r, 'issuedAt'))}
                  </p>
                  <FinancialRecordDetails
                    kind="receipts"
                    id={text(r, 'receiptId')}
                    scope={selector}
                  />
                </div>
              ))}
            </Panel>
          </div>
          <Panel title="Lịch sử hóa đơn">
            <Timeline
              label="Thay đổi trạng thái hóa đơn"
              entries={rows(invoice.data?.history ?? []).map((h) => ({
                id: text(h, 'invoiceStatusHistoryId'),
                title: (
                  <span>
                    {h.fromStatus ? `${invoiceStatus(text(h, 'fromStatus')).label} → ` : ''}
                    {invoiceStatus(text(h, 'toStatus')).label}
                  </span>
                ),
                meta: formatDateTime(text(h, 'changedAt')),
                description: text(h, 'reason') || undefined,
              }))}
            />
            {rows(invoice.data?.history ?? []).length === 0 ? (
              <p className="text-fg-muted">Chưa có lịch sử thay đổi.</p>
            ) : null}
          </Panel>
        </>
      ) : null}
      <ConfirmDialog
        open={action !== null}
        title={action === 'issue' ? 'Phát hành hóa đơn?' : 'Hủy hóa đơn?'}
        confirmLabel={action === 'issue' ? 'Phát hành' : 'Hủy hóa đơn'}
        cancelLabel="Quay lại"
        confirmVariant={action === 'void' ? 'danger' : 'primary'}
        busy={invoice.busy}
        confirmDisabled={!invoice.writable || !(action === 'issue' ? canIssue : canVoid)}
        description={
          action === 'void'
            ? 'Chỉ hủy hóa đơn chưa nhận tiền. Doanh nghiệp sẽ không thể thanh toán hóa đơn này.'
            : 'Nội dung và số tiền được giữ cố định sau khi phát hành.'
        }
        onCancel={() => setAction(null)}
        onConfirm={async () => {
          if (!action || !i) return;
          const outcome = await invoice.mutate(
            `${base}/${action}`,
            {
              version: version(i),
            },
            'POST',
            selector,
          );
          if (outcome.status === 'success') setAction(null);
        }}
      >
        {invoice.error ? (
          <Alert tone="danger">
            {paymentLifecycleError(invoice.error) ??
              'Thao tác chưa thành công. Quay lại và tải lại hóa đơn trước khi thử lại.'}
          </Alert>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
function transactionStatus(value: string) {
  const labels = {
    SUCCEEDED: { label: 'Thành công', tone: 'success' },
    PENDING: { label: 'Chờ xác nhận', tone: 'warning' },
    FAILED: { label: 'Thất bại', tone: 'danger' },
    REVERSED: { label: 'Đã đảo giao dịch', tone: 'neutral' },
  } as const;
  return (
    labels[value as keyof typeof labels] ?? { label: 'Không xác định', tone: 'neutral' as const }
  );
}
