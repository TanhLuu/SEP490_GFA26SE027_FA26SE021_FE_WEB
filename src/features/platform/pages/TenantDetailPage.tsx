import { ConfirmOperation } from '@/shared/ui/ManagementControls';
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
  Timeline,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { billingApi } from '../api/billingApi';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import { TenantSitePanel } from '../components/TenantSitePanel';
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

type LifecycleAction = 'reactivate' | 'start-closing' | 'close';

const LIFECYCLE: Record<
  LifecycleAction,
  { label: string; title: string; description: string; danger: boolean }
> = {
  reactivate: {
    label: 'Kích hoạt lại',
    title: 'Kích hoạt lại hiệp hội?',
    description:
      'Mở lại hiệp hội để đăng ký hoặc gia hạn gói. Các chức năng chỉ sử dụng được khi có gói còn hiệu lực.',
    danger: false,
  },
  'start-closing': {
    label: 'Bắt đầu đóng',
    title: 'Bắt đầu đóng hiệp hội?',
    description:
      'Hiệp hội chuyển sang trạng thái đang đóng và dừng hoạt động. Sau khi đóng, Super Admin có thể mở lại để đăng ký hoặc gia hạn gói.',
    danger: true,
  },
  close: {
    label: 'Đóng hiệp hội',
    title: 'Đóng hiệp hội?',
    description: 'Hiệp hội dừng hoạt động. Super Admin có thể mở lại để đăng ký hoặc gia hạn gói.',
    danger: true,
  },
};

/** Lifecycle actions offered per tenant status (Tenant domain transitions). */
function availableActions(status: TenantStatus): LifecycleAction[] {
  switch (status) {
    case 'ACTIVE':
      return ['start-closing'];
    case 'CLOSING':
      return ['close'];
    case 'CLOSED':
      return ['reactivate'];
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
                      {formatMoney(row.planVersion.priceAmount)} /{' '}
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
              cell: (row) => (
                <Link
                  className="text-primary underline"
                  to={`/admin/finance/invoices/${row.invoiceId}`}
                >
                  {row.invoiceNumber}
                </Link>
              ),
            },
            {
              header: 'Tổng tiền',
              align: 'right',
              cell: (row) => formatMoney(row.totalAmount),
            },
            {
              header: 'Đã thu',
              align: 'right',
              hideOnMobile: true,
              cell: (row) => formatMoney(row.paidAmount),
            },
            { header: 'Hạn', hideOnMobile: true, cell: (row) => formatDate(row.dueAt) ?? '—' },
            { header: 'Trạng thái', cell: (row) => <StatusBadge {...invoiceStatus(row.status)} /> },
          ]}
        />
      )}
    </Panel>
  );
}

/** `/admin/tenants/:tenantId`: tenant lifecycle, provisioning, history and purchased terms. */
export function TenantDetailPage() {
  const { tenantId = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenant(tenantId, signal),
    [tenantId],
  );
  const tenant = useAsyncResource(loader);
  const action = useResourceAction(tenant.reload);
  const [pending, setPending] = useState<LifecycleAction | 'provision' | null>(null);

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
    const lifecycle = pending;
    await action.execute((signal) => platformApi.tenantLifecycle(tenantId, lifecycle, signal), {
      success: `Đã thực hiện: ${LIFECYCLE[lifecycle].label.toLowerCase()}.`,
      errors: {
        conflict:
          lifecycle === 'reactivate'
            ? 'Không thể kích hoạt lại: trạng thái hiệp hội đã thay đổi. Dữ liệu đã được tải lại.'
            : undefined,
      },
    });
    setPending(null);
  }

  function open(next: LifecycleAction | 'provision') {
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
      description: item.reason ?? undefined,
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
            {data.status === 'ACTIVE' || data.status === 'SUSPENDED' ? (
              <ConfirmOperation
                title={data.status === 'ACTIVE' ? 'Tạm đình chỉ hiệp hội' : 'Khôi phục hoạt động'}
                variant={data.status === 'ACTIVE' ? 'danger' : 'primary'}
                reason
                disabled={action.pending}
                busy={action.pending}
                description={
                  data.status === 'ACTIVE'
                    ? 'Tạm dừng nghiệp vụ của hiệp hội. Giữ quyền AA để xem lý do và gửi hỗ trợ; giữ dữ liệu, hóa đơn và thời hạn gói.'
                    : 'Khôi phục hiệp hội. Nghiệp vụ chỉ sử dụng được khi gói nền tảng còn hiệu lực; không tự mở khóa tài khoản.'
                }
                onConfirm={async (reason) =>
                  Boolean(
                    await action.execute(
                      (signal) =>
                        platformApi.tenantSuspension(
                          tenantId,
                          data.status === 'ACTIVE' ? 'suspend' : 'restore',
                          data.version,
                          reason,
                          signal,
                        ),
                      {
                        success:
                          data.status === 'ACTIVE'
                            ? 'Đã tạm đình chỉ hiệp hội.'
                            : 'Đã khôi phục hoạt động hiệp hội.',
                      },
                    ),
                  )
                }
              />
            ) : null}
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
          Hiệp hội đã được tạo. Quản trị hiệp hội cần chọn gói và thanh toán kỳ đầu để hệ thống hoàn
          tất kích hoạt.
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
                { label: 'Khởi tạo lúc', value: formatDateTime(data.provisionedAt) },
                { label: 'Kích hoạt lúc', value: formatDateTime(data.activatedAt) },
                { label: 'Đóng lúc', value: formatDateTime(data.closedAt) },
              ]}
            />
          </Panel>
          <TenantSitePanel tenantId={tenantId} />
          <SubscriptionsPanel tenantId={tenantId} />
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
      />
    </div>
  );
}
