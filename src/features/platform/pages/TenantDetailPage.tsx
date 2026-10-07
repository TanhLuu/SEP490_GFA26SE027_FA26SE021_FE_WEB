import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  DetailList,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
  TextAreaField,
  Timeline,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { billingApi } from '../api/billingApi';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import { TenantOverridesPanel } from '../components/TenantOverridesPanel';
import type { BillingInvoice } from '../model/billingContracts';
import { invoiceStatus } from '../model/billingLabels';
import type { Subscription, TenantStatus } from '../model/contracts';
import {
  billingPeriodLabel,
  subscriptionOperationLabel,
  subscriptionStatus,
  tenantStatus,
} from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';

type LifecycleAction = 'suspend' | 'reactivate' | 'start-closing' | 'close';

const LIFECYCLE: Record<
  LifecycleAction,
  { label: string; title: string; description: string; danger: boolean }
> = {
  suspend: {
    label: 'Tạm đình chỉ',
    title: 'Tạm đình chỉ hiệp hội?',
    description:
      'Hiệp hội ngừng hoạt động ngay; quyền Quản trị hiệp hội bị thu hồi theo tiến trình đồng bộ với IAM.',
    danger: true,
  },
  reactivate: {
    label: 'Kích hoạt lại',
    title: 'Kích hoạt lại hiệp hội?',
    description: 'Chỉ thực hiện được khi hiệp hội còn kỳ đăng ký hợp lệ.',
    danger: false,
  },
  'start-closing': {
    label: 'Bắt đầu đóng',
    title: 'Bắt đầu đóng hiệp hội?',
    description:
      'Hiệp hội chuyển sang trạng thái đang đóng và không còn hoạt động. Bước này không thể hoàn tác.',
    danger: true,
  },
  close: {
    label: 'Đóng hiệp hội',
    title: 'Đóng hiệp hội vĩnh viễn?',
    description: 'Đây là bước cuối của vòng đời hiệp hội và không thể hoàn tác.',
    danger: true,
  },
};

/** Lifecycle actions offered per tenant status (Tenant domain transitions). */
function availableActions(status: TenantStatus): LifecycleAction[] {
  switch (status) {
    case 'ACTIVE':
      return ['suspend', 'start-closing'];
    case 'SUSPENDED':
      return ['reactivate', 'start-closing'];
    case 'CLOSING':
      return ['close'];
    default:
      return [];
  }
}

function SubscriptionsPanel({ tenantId }: { tenantId: string }) {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminTenantSubscriptions(tenantId, { page, pageSize: 10 }, signal),
    [tenantId, page],
  );
  const subscriptions = useAsyncResource(loader);
  return (
    <Panel title="Các kỳ đăng ký" flush>
      {subscriptions.status === 'error' && !subscriptions.data ? (
        <ErrorBlock
          error={subscriptions.error}
          message={platformErrorMessage(subscriptions.error)}
          onRetry={subscriptions.reload}
        />
      ) : !subscriptions.data ? (
        <LoadingBlock rows={2} />
      ) : subscriptions.data.items.length === 0 ? (
        <p className="px-5 py-4 text-body text-fg-secondary">Chưa có kỳ đăng ký.</p>
      ) : (
        <>
          <DataTable<Subscription>
            caption="Các kỳ đăng ký"
            rows={subscriptions.data.items}
            rowKey={(row) => row.subscriptionId}
            columns={[
              {
                header: 'Kỳ',
                cell: (row) => (
                  <div>
                    <p className="font-medium">
                      {formatDate(row.startsAt)} – {formatDate(row.endsAt)}
                    </p>
                    <p className="text-caption text-fg-secondary">
                      {subscriptionOperationLabel(row.operation)} · v{row.planVersion.versionNo} ·{' '}
                      {formatMoney(row.planVersion.priceAmount, row.planVersion.currency)} /{' '}
                      {billingPeriodLabel(row.planVersion.billingPeriod).toLowerCase()}
                    </p>
                  </div>
                ),
              },
              {
                header: 'Trạng thái',
                cell: (row) => (
                  <div className="flex flex-col gap-1">
                    <StatusBadge {...subscriptionStatus(row.status)} />
                    {row.cancelAtPeriodEnd ? (
                      <span className="text-caption text-fg-secondary">Hủy khi hết kỳ</span>
                    ) : null}
                  </div>
                ),
              },
              {
                header: 'Thanh toán',
                hideOnMobile: true,
                cell: (row) => (row.paymentVerified ? 'Đã xác nhận' : 'Chưa xác nhận'),
              },
            ]}
          />
          {subscriptions.data.totalPages > 1 ? (
            <Pagination
              page={subscriptions.data.page}
              totalPages={subscriptions.data.totalPages}
              totalCount={subscriptions.data.totalCount}
              onPageChange={setPage}
            />
          ) : null}
        </>
      )}
    </Panel>
  );
}

function PlatformInvoicesPanel({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) =>
      billingApi.subscriptionInvoices({ iamScopeType: 'PLATFORM' }, tenantId, undefined, signal),
    [tenantId],
  );
  const invoices = useAsyncResource(loader);
  return (
    <Panel
      title="Hóa đơn phí nền tảng"
      description="Dữ liệu chỉ đọc từ hệ thống thanh toán. Trạng thái đã thanh toán chỉ do hệ thống thanh toán xác nhận."
      flush
    >
      {invoices.status === 'error' && !invoices.data ? (
        <ErrorBlock
          error={invoices.error}
          message={platformErrorMessage(invoices.error, {
            unavailable: 'Hệ thống thanh toán tạm thời không khả dụng.',
          })}
          onRetry={invoices.reload}
        />
      ) : !invoices.data ? (
        <LoadingBlock rows={2} />
      ) : invoices.data.items.length === 0 ? (
        <p className="px-5 py-4 text-body text-fg-secondary">Chưa có hóa đơn phí nền tảng.</p>
      ) : (
        <DataTable<BillingInvoice>
          caption="Hóa đơn phí nền tảng"
          rows={invoices.data.items}
          rowKey={(row) => row.invoiceId}
          columns={[
            {
              header: 'Số hóa đơn',
              cell: (row) => <span className="font-mono text-caption">{row.invoiceNumber}</span>,
            },
            {
              header: 'Tổng tiền',
              align: 'right',
              cell: (row) => formatMoney(row.totalAmount, row.currency),
            },
            {
              header: 'Đã thu',
              align: 'right',
              hideOnMobile: true,
              cell: (row) => formatMoney(row.paidAmount, row.currency),
            },
            { header: 'Hạn', hideOnMobile: true, cell: (row) => formatDate(row.dueAt) ?? '—' },
            { header: 'Trạng thái', cell: (row) => <StatusBadge {...invoiceStatus(row.status)} /> },
          ]}
        />
      )}
    </Panel>
  );
}

/** `/admin/tenants/:tenantId`: tenant lifecycle, provisioning, history, terms and overrides. */
export function TenantDetailPage() {
  const { tenantId = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenant(tenantId, signal),
    [tenantId],
  );
  const tenant = useAsyncResource(loader);
  const action = useResourceAction(tenant.reload);
  const [pending, setPending] = useState<LifecycleAction | 'provision' | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>();

  const data = tenant.data;

  async function confirm() {
    if (!pending) return;
    if (pending === 'provision') {
      await action.execute((signal) => platformApi.completeProvisioning(tenantId, signal), {
        success: 'Đã hoàn tất khởi tạo hiệp hội.',
        errors: {
          conflict:
            'Chưa đủ điều kiện hoàn tất khởi tạo (cần kỳ đầu đã thanh toán, hồ sơ hiệp hội và bước chuẩn bị quyền IAM đã đồng bộ). Dữ liệu đã được tải lại.',
        },
      });
      setPending(null);
      return;
    }
    if (!reason.trim()) {
      setReasonError('Vui lòng nhập lý do.');
      return;
    }
    const lifecycle = pending;
    await action.execute(
      (signal) => platformApi.tenantLifecycle(tenantId, lifecycle, reason.trim(), signal),
      {
        success: `Đã thực hiện: ${LIFECYCLE[lifecycle].label.toLowerCase()}.`,
        errors: {
          conflict:
            lifecycle === 'reactivate'
              ? 'Không thể kích hoạt lại: hiệp hội không còn kỳ đăng ký hợp lệ hoặc trạng thái đã thay đổi. Dữ liệu đã được tải lại.'
              : undefined,
        },
      },
    );
    setPending(null);
  }

  function open(next: LifecycleAction | 'provision') {
    setReason('');
    setReasonError(undefined);
    setPending(next);
  }

  if (tenant.status === 'error' && !data) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <Panel flush>
          <ErrorBlock
            error={tenant.error}
            message={platformErrorMessage(tenant.error, { notFound: 'Không tìm thấy hiệp hội.' })}
            onRetry={tenant.reload}
          />
        </Panel>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <Panel flush>
          <LoadingBlock />
        </Panel>
      </div>
    );
  }

  const actions = availableActions(data.status);
  const history = [...data.statusHistory]
    .sort((a, b) => Date.parse(b.changedAt) - Date.parse(a.changedAt))
    .map((item) => ({
      id: item.historyId,
      title: (
        <span className="flex flex-wrap items-center gap-2">
          {item.fromStatus ? `${tenantStatus(item.fromStatus).label} →` : 'Khởi tạo →'}
          <StatusBadge {...tenantStatus(item.toStatus)} />
        </span>
      ),
      meta: formatDateTime(item.changedAt),
      description: item.reason,
    }));
  const lifecycleCopy = pending && pending !== 'provision' ? LIFECYCLE[pending] : null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title={data.legalName}
        meta={<StatusBadge {...tenantStatus(data.status)} />}
        description={<span className="font-mono">{data.tenantCode}</span>}
        breadcrumbs={[{ label: 'Hiệp hội', to: platformPaths.tenants }, { label: data.legalName }]}
        actions={
          <>
            {data.status === 'PROVISIONING' ? (
              <Button onClick={() => open('provision')}>Hoàn tất khởi tạo</Button>
            ) : null}
            {actions.map((item) => (
              <Button
                key={item}
                variant={LIFECYCLE[item].danger ? 'danger' : 'primary'}
                onClick={() => open(item)}
              >
                {LIFECYCLE[item].label}
              </Button>
            ))}
          </>
        }
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      {data.status === 'PENDING' ? (
        <Alert tone="info">
          Hiệp hội đang chờ người đăng ký thanh toán kỳ đầu. Trạng thái chỉ chuyển khi hệ thống
          thanh toán xác nhận giao dịch.
        </Alert>
      ) : null}
      {data.status === 'PROVISIONING' ? (
        <Alert tone="info">
          Kỳ đầu đã được thanh toán. Hệ thống tự hoàn tất khởi tạo khi đủ điều kiện; bạn có thể kích
          hoạt thủ công với cùng điều kiện kiểm tra.
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Tổng quan">
            <DetailList
              items={[
                { label: 'Tên hiển thị', value: data.profile?.displayName },
                { label: 'Email liên hệ', value: data.profile?.contactEmail },
                { label: 'Múi giờ', value: data.timezone },
                { label: 'Ngôn ngữ', value: data.locale },
                { label: 'Khởi tạo lúc', value: formatDateTime(data.provisionedAt) },
                { label: 'Kích hoạt lúc', value: formatDateTime(data.activatedAt) },
                { label: 'Đóng lúc', value: formatDateTime(data.closedAt) },
                {
                  label: 'Hồ sơ đăng ký nguồn',
                  value: data.sourceAssociationRegistrationId ? (
                    <Link
                      to={platformPaths.registration(data.sourceAssociationRegistrationId)}
                      className="text-primary hover:underline"
                    >
                      Xem hồ sơ
                    </Link>
                  ) : null,
                },
              ]}
            />
          </Panel>
          <SubscriptionsPanel tenantId={tenantId} />
          <TenantOverridesPanel tenantId={tenantId} kind="feature" />
          <TenantOverridesPanel tenantId={tenantId} kind="quota" />
          <PlatformInvoicesPanel tenantId={tenantId} />
        </div>
        <Panel title="Lịch sử trạng thái">
          {history.length === 0 ? (
            <p className="text-body text-fg-secondary">Chưa có thay đổi trạng thái.</p>
          ) : (
            <Timeline label="Lịch sử trạng thái" entries={history} />
          )}
        </Panel>
      </div>

      <ConfirmDialog
        open={pending === 'provision'}
        title="Hoàn tất khởi tạo hiệp hội?"
        description="Hệ thống kiểm tra kỳ đầu đã thanh toán, hồ sơ hiệp hội và bước chuẩn bị quyền IAM trước khi kích hoạt. Quyền Quản trị hiệp hội được cấp theo tiến trình đồng bộ với IAM."
        confirmLabel="Hoàn tất khởi tạo"
        confirmVariant="primary"
        busy={action.pending}
        onCancel={() => setPending(null)}
        onConfirm={() => void confirm()}
      />
      <ConfirmDialog
        open={lifecycleCopy !== null}
        title={lifecycleCopy?.title ?? ''}
        description={lifecycleCopy ? `${data.legalName}: ${lifecycleCopy.description}` : undefined}
        confirmLabel={lifecycleCopy?.label ?? ''}
        confirmVariant={lifecycleCopy?.danger ? 'danger' : 'primary'}
        busy={action.pending}
        onCancel={() => setPending(null)}
        onConfirm={() => void confirm()}
      >
        <TextAreaField
          label="Lý do"
          name="lifecycleReason"
          required
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={reasonError}
        />
      </ConfirmDialog>
    </div>
  );
}
