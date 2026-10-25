import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';
import { InvoicePaymentAttempts } from '@/features/payment/components/InvoicePaymentAttempts';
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
  Icon,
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
import '../styles/tenantInteractions.css';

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
    <Panel title="Các kỳ đăng ký gói" flush>
      {subscriptions.status === 'error' && !subscriptions.data ? (
        <ErrorBlock
          error={subscriptions.error}
          message={platformErrorMessage(subscriptions.error)}
          onRetry={subscriptions.reload}
        />
      ) : !subscriptions.data ? (
        <LoadingBlock rows={2} />
      ) : subscriptions.data.items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-fg-secondary">Chưa có kỳ đăng ký nào.</p>
      ) : (
        <>
          <DataTable<Subscription>
            caption="Các kỳ đăng ký"
            rows={subscriptions.data.items}
            rowKey={(row) => row.subscriptionId}
            columns={[
              {
                header: 'Kỳ đăng ký',
                cell: (row) => (
                  <div className="py-1">
                    <p className="font-semibold text-fg">
                      {formatDate(row.startsAt)} – {formatDate(row.endsAt)}
                    </p>
                    <p className="text-xs text-fg-secondary mt-0.5">
                      {subscriptionOperationLabel(row.operation)} · Phiên bản v
                      {row.planVersion.versionNo} ·{' '}
                      <span className="font-medium text-fg">
                        {formatMoney(row.planVersion.priceAmount)}
                      </span>{' '}
                      / {billingPeriodLabel(row.planVersion.billingPeriod).toLowerCase()}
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
                      <span className="text-xs text-amber-600 font-medium">Hủy khi hết kỳ</span>
                    ) : null}
                  </div>
                ),
              },
              {
                header: 'Thanh toán',
                hideOnMobile: true,
                cell: (row) => (
                  <span
                    className={
                      row.paymentVerified
                        ? 'text-xs font-semibold text-emerald-600'
                        : 'text-xs text-fg-muted'
                    }
                  >
                    {row.paymentVerified ? '✓ Đã xác nhận' : 'Chưa xác nhận'}
                  </span>
                ),
              },
            ]}
          />
          {subscriptions.data.totalPages > 1 ? (
            <div className="border-t border-border px-4 py-3">
              <Pagination
                page={subscriptions.data.page}
                totalPages={subscriptions.data.totalPages}
                totalCount={subscriptions.data.totalCount}
                disabled={subscriptions.status === 'loading'}
                onPageChange={setPage}
              />
            </div>
          ) : null}
        </>
      )}
    </Panel>
  );
}

function PlatformInvoicesPanel({ tenantId }: { tenantId: string }) {
  const [selectedInvoice, setSelectedInvoice] = useState<string | null>(null);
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
        <p className="px-5 py-6 text-sm text-fg-secondary">Chưa có hóa đơn phí nền tảng nào.</p>
      ) : (
        <>
          <DataTable<BillingInvoice>
            caption="Hóa đơn phí nền tảng"
            rows={invoices.data.items}
            rowKey={(row) => row.invoiceId}
            columns={[
              {
                header: 'Số hóa đơn',
                cell: (row) => (
                  <Link
                    className="font-semibold text-primary hover:underline"
                    to={`/admin/finance/invoices/${row.invoiceId}`}
                  >
                    {row.invoiceNumber}
                  </Link>
                ),
              },
              {
                header: 'Tổng tiền',
                align: 'right',
                cell: (row) => (
                  <span className="font-semibold text-fg">{formatMoney(row.totalAmount)}</span>
                ),
              },
              {
                header: 'Đã thu',
                align: 'right',
                hideOnMobile: true,
                cell: (row) => (
                  <span
                    className={
                      row.paidAmount > 0 ? 'text-emerald-600 font-medium' : 'text-fg-muted'
                    }
                  >
                    {formatMoney(row.paidAmount)}
                  </span>
                ),
              },
              {
                header: 'Hạn thanh toán',
                hideOnMobile: true,
                cell: (row) => (
                  <span className="text-sm text-fg-secondary">{formatDate(row.dueAt) ?? '—'}</span>
                ),
              },
              {
                header: 'Trạng thái',
                cell: (row) => (
                  <div className="space-y-2">
                    <StatusBadge {...invoiceStatus(row.status)} />
                    <Button variant="ghost" onClick={() => setSelectedInvoice(row.invoiceId)}>
                      Xem các lần thanh toán
                    </Button>
                  </div>
                ),
              },
            ]}
          />
          {selectedInvoice ? (
            <InvoicePaymentAttempts
              key={selectedInvoice}
              invoiceId={selectedInvoice}
              scopeType="PLATFORM"
            />
          ) : null}
        </>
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
  const [activeTab, setActiveTab] = useState<'overview' | 'billing' | 'history'>('overview');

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
      <div className="sa-tenant-workspace mx-auto w-full max-w-7xl">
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
      <div className="sa-tenant-workspace mx-auto w-full max-w-7xl">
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
    <div className="sa-tenant-workspace">
      <ManagementWorkspace
        category=""
        icon="association"
        back={
          <>
            <Link
              to={platformPaths.tenants}
              className="inline-flex w-fit items-center gap-2 rounded-md text-body font-medium text-fg-secondary transition-colors hover:text-primary"
            >
              <Icon name="arrowRight" className="h-4 w-4 rotate-180" />
              Danh sách hiệp hội
            </Link>
          </>
        }
        header={
          <>
            <PageHeader
              title={data.legalName}
              meta={
                <div className="flex items-center gap-2">
                  <StatusBadge {...tenantStatus(data.status)} />
                </div>
              }
              actions={
                <div className="sa-tenant-actions flex flex-wrap items-center gap-2">
                  {data.status === 'ACTIVE' || data.status === 'SUSPENDED' ? (
                    <ConfirmOperation
                      title={
                        data.status === 'ACTIVE' ? 'Tạm đình chỉ hiệp hội' : 'Khôi phục hoạt động'
                      }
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
                    <Button
                      variant="primary"
                      disabled={action.pending}
                      onClick={() => open('provision')}
                    >
                      Hoàn tất khởi tạo
                    </Button>
                  ) : null}
                  {actions.map((item) => (
                    <Button
                      key={item}
                      variant={LIFECYCLE[item].danger ? 'danger' : 'primary'}
                      disabled={action.pending}
                      onClick={() => open(item)}
                    >
                      {LIFECYCLE[item].label}
                    </Button>
                  ))}
                </div>
              }
            />
          </>
        }
        feedback={
          <>
            <ActionFeedbackAlert feedback={action.feedback} />
            {data.status === 'PENDING' ? (
              <Alert tone="info">
                Hiệp hội đã được tạo. Quản trị hiệp hội cần chọn gói và thanh toán kỳ đầu để hệ
                thống hoàn tất kích hoạt.
              </Alert>
            ) : null}
            {data.status === 'PROVISIONING' ? (
              <Alert tone="info">
                Kỳ đầu đã được thanh toán. Hệ thống tự hoàn tất khởi tạo khi đủ điều kiện; bạn có
                thể kích hoạt thủ công với cùng điều kiện kiểm tra.
              </Alert>
            ) : null}
          </>
        }
        summary={
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs text-fg-muted font-medium">Email liên hệ</p>
                <p className="mt-1 text-sm font-semibold text-fg truncate">
                  {data.profile?.contactEmail || 'Chưa cập nhật'}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs text-fg-muted font-medium">Khởi tạo lúc</p>
                <p className="mt-1 text-sm font-semibold text-fg">
                  {data.provisionedAt ? formatDateTime(data.provisionedAt) : 'Chưa khởi tạo'}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs text-fg-muted font-medium">Kích hoạt lúc</p>
                <p className="mt-1 text-sm font-semibold text-fg">
                  {data.activatedAt ? formatDateTime(data.activatedAt) : 'Chưa kích hoạt'}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs text-fg-muted font-medium">Trạng thái đóng</p>
                <p className="mt-1 text-sm font-semibold text-fg">
                  {data.closedAt ? formatDateTime(data.closedAt) : 'Chưa đóng'}
                </p>
              </div>
            </div>
          </>
        }
        toolbar={
          <>
            <div
              className="flex border-b border-border gap-2"
              role="tablist"
              aria-label="Thông tin hiệp hội"
              onKeyDown={(event) => {
                const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
                if (!keys.includes(event.key)) return;
                const tabs = Array.from(
                  event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
                );
                const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
                if (current < 0) return;
                event.preventDefault();
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? tabs.length - 1
                      : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) %
                        tabs.length;
                tabs[next]?.focus();
                tabs[next]?.click();
              }}
            >
              <button
                type="button"
                role="tab"
                id="sa-tenant-overview-tab"
                aria-controls="sa-tenant-tab-panel"
                tabIndex={activeTab === 'overview' ? 0 : -1}
                aria-selected={activeTab === 'overview'}
                onClick={() => setActiveTab('overview')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                  activeTab === 'overview'
                    ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                    : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
                }`}
              >
                <Icon name="association" className="h-4 w-4" />
                <span>Tổng quan & Cổng kết nối</span>
              </button>
              <button
                type="button"
                role="tab"
                id="sa-tenant-billing-tab"
                aria-controls="sa-tenant-tab-panel"
                tabIndex={activeTab === 'billing' ? 0 : -1}
                aria-selected={activeTab === 'billing'}
                onClick={() => setActiveTab('billing')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                  activeTab === 'billing'
                    ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                    : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
                }`}
              >
                <Icon name="payments" className="h-4 w-4" />
                <span>Gói dịch vụ & Hóa đơn</span>
              </button>
              <button
                type="button"
                role="tab"
                id="sa-tenant-history-tab"
                aria-controls="sa-tenant-tab-panel"
                tabIndex={activeTab === 'history' ? 0 : -1}
                aria-selected={activeTab === 'history'}
                onClick={() => setActiveTab('history')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px ${
                  activeTab === 'history'
                    ? 'border-primary text-primary bg-primary/5 rounded-t-lg'
                    : 'border-transparent text-fg-muted hover:text-fg hover:border-border'
                }`}
              >
                <Icon name="compass" className="h-4 w-4" />
                <span>Lịch sử trạng thái</span>
                {history.length > 0 ? (
                  <span className="rounded-full bg-subtle px-2 py-0.5 text-xs text-fg font-medium">
                    {history.length}
                  </span>
                ) : null}
              </button>
            </div>
          </>
        }
        dialogs={
          <>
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
              description={
                lifecycleCopy ? `${data.legalName}: ${lifecycleCopy.description}` : undefined
              }
              confirmLabel={lifecycleCopy?.label ?? ''}
              confirmVariant={lifecycleCopy?.danger ? 'danger' : 'primary'}
              busy={action.pending}
              onCancel={() => setPending(null)}
              onConfirm={() => void confirm()}
            />
          </>
        }
        toolbarLabel="Nội dung hồ sơ"
      >
        <div
          role="tabpanel"
          id="sa-tenant-tab-panel"
          aria-labelledby={`sa-tenant-${activeTab}-tab`}
          tabIndex={0}
          className="rounded-xl"
        >
          {activeTab === 'overview' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Panel title="Thông tin hiệp hội">
                <DetailList
                  items={[
                    { label: 'Tên pháp lý', value: data.legalName },
                    { label: 'Tên hiển thị', value: data.profile?.displayName },
                    { label: 'Email liên hệ', value: data.profile?.contactEmail },
                    { label: 'Ngày tạo hệ thống', value: formatDateTime(data.createdAt) },
                  ]}
                />
              </Panel>
              <TenantSitePanel tenantId={tenantId} />
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="flex flex-col gap-6">
              <SubscriptionsPanel tenantId={tenantId} />
              <PlatformInvoicesPanel tenantId={tenantId} />
            </div>
          )}

          {activeTab === 'history' && (
            <Panel title="Lịch sử thay đổi trạng thái">
              {history.length === 0 ? (
                <p className="p-4 text-sm text-fg-secondary">Chưa có thay đổi trạng thái nào.</p>
              ) : (
                <div className="p-4">
                  <Timeline label="Lịch sử trạng thái" entries={history} />
                </div>
              )}
            </Panel>
          )}
        </div>
      </ManagementWorkspace>
    </div>
  );
}
