import { SupportSubscriptionDetail } from '@/features/support';
import { BrandImage } from '@/shared/ui/BrandImage';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';

import { useCallback, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  DetailList,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
  Timeline,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';

import {
  platformApi,
  ActionFeedbackAlert,
  tenantChangeApi,
  TenantFeatureSettingsPanel,
  tenantStatus,
  platformErrorMessage,
  useResourceAction,
} from '@/features/platform';
import { AdminLegalPanel } from '../components/AdminLegalPanel';
import { TenantChangeRequestsTab } from '../components/TenantChangeReview';
import { TenantSitePanel } from '../components/TenantSitePanel';
import { TenantStoragePanel } from '../components/TenantStoragePanel';
import type { TenantStatus } from '@/features/platform';
import { platformPaths } from '../platformPaths';
import { TenantDetailSummary } from '../components/TenantDetailSummary';
import { TenantDetailTabs, type TenantDetailTab } from '../components/TenantDetailTabs';
import { SubscriptionsPanel, PlatformInvoicesPanel } from '../components/TenantBillingPanels';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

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

/** `/admin/tenants/:tenantId`: tenant lifecycle, provisioning, history and purchased terms. */
export function TenantDetailPage() {
  useBodyClass('sa-tenant-workspace-open');
  const { tenantId = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenant(tenantId, signal),
    [tenantId],
  );
  const tenant = useAsyncResource(loader);
  const changeRequestsLoader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.queue(tenantId, 'SUBMITTED', signal),
    [tenantId],
  );
  const changeRequests = useAsyncResource(changeRequestsLoader);
  const action = useResourceAction(tenant.reload);
  const [pending, setPending] = useState<LifecycleAction | 'provision' | null>(null);
  const [supportQuery] = useSearchParams();
  const [activeTab, setActiveTab] = useState<TenantDetailTab>(() => {
    const requested = supportQuery.get('tab');
    return requested === 'billing' ||
      requested === 'changes' ||
      requested === 'legal' ||
      requested === 'features'
      ? requested
      : 'overview';
  });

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
      <div className="mx-auto w-full max-w-7xl">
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
      <div className="mx-auto w-full max-w-7xl">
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
    <ManagementWorkspace
      className="sa-tenant-workspace sa-tenant-detail"
      category="Hồ sơ hiệp hội"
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
          {data.branding?.logoUrl ? (
            <BrandImage
              src={data.branding.logoUrl}
              authenticated
              alt={`Logo ${data.legalName}`}
              className="mb-3 h-14 max-w-40 object-contain"
            />
          ) : null}
          <PageHeader
            title={data.legalName}
            meta={
              <div className="flex items-center gap-2">
                <StatusBadge {...tenantStatus(data.status)} />
                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-subtle text-fg-secondary">
                  {data.tenantCode}
                </span>
              </div>
            }
            description={
              data.profile?.displayName ??
              'Chi tiết thông tin, trang cổng hiệp hội và kỳ đăng ký gói.'
            }
            actions={
              <div className="sa-tenant-actions flex flex-wrap items-center gap-2">
                {data.status === 'ACTIVE' || data.status === 'SUSPENDED' ? (
                  <ConfirmOperation
                    title={
                      data.status === 'ACTIVE' ? 'Tạm đình chỉ hiệp hội' : 'Khôi phục hoạt động'
                    }
                    variant={data.status === 'ACTIVE' ? 'warning' : 'primary'}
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
                  <Button variant="primary" onClick={() => open('provision')}>
                    Hoàn tất khởi tạo
                  </Button>
                ) : null}
                {actions.map((item) => (
                  <Button
                    key={item}
                    variant={
                      item === 'start-closing'
                        ? 'danger'
                        : item === 'reactivate'
                          ? 'primary'
                          : 'warning'
                    }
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
              Hiệp hội đã được tạo. Quản trị hiệp hội cần chọn gói và thanh toán kỳ đầu để hệ thống
              hoàn tất kích hoạt.
            </Alert>
          ) : null}
          {data.status === 'PROVISIONING' ? (
            <Alert tone="info">
              Kỳ đầu đã được thanh toán. Hệ thống tự hoàn tất khởi tạo khi đủ điều kiện; bạn có thể
              kích hoạt thủ công với cùng điều kiện kiểm tra.
            </Alert>
          ) : null}
        </>
      }
      summary={<TenantDetailSummary tenant={data} />}
      toolbar={
        <TenantDetailTabs
          active={activeTab}
          onSelect={setActiveTab}
          tabs={[
            { id: 'overview', label: 'Tổng quan & Cổng kết nối', icon: 'association' },
            { id: 'billing', label: 'Gói dịch vụ & Hóa đơn', icon: 'payments' },
            { id: 'features', label: 'Quyền tính năng' },
            { id: 'legal', label: 'Hồ sơ pháp lý', icon: 'document' },
            {
              id: 'changes',
              label: 'Thay đổi thông tin',
              icon: 'shield',
              count: changeRequests.data?.length,
            },
            { id: 'history', label: 'Lịch sử trạng thái', icon: 'compass', count: history.length },
          ]}
        />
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
                  { label: 'Tên viết tắt', value: data.profile?.shortName },
                  { label: 'Mã hiệp hội', value: data.tenantCode },
                  { label: 'Email liên hệ', value: data.profile?.contactEmail },
                  { label: 'Số điện thoại', value: data.profile?.contactPhone },
                  { label: 'Địa chỉ', value: data.profile?.addressText },
                  { label: 'Ngày tạo hệ thống', value: formatDateTime(data.createdAt) },
                ]}
              />
            </Panel>
            <TenantSitePanel key={`${tenantId}:${data.status}`} tenantId={tenantId} />
            <div className="lg:col-span-2">
              <TenantStoragePanel tenantId={tenantId} />
            </div>
          </div>
        )}

        {activeTab === 'billing' && (
          <div className="flex flex-col gap-6">
            {supportQuery.get('subscriptionId') ? (
              <SupportSubscriptionDetail
                tenantId={tenantId}
                subscriptionId={supportQuery.get('subscriptionId') ?? ''}
              />
            ) : null}
            <SubscriptionsPanel tenantId={tenantId} />
            <PlatformInvoicesPanel tenantId={tenantId} />
          </div>
        )}

        {activeTab === 'features' && (
          <TenantFeatureSettingsPanel key={tenantId} tenantId={tenantId} manage />
        )}

        {activeTab === 'legal' && <AdminLegalPanel tenantId={tenantId} onChanged={tenant.reload} />}

        {activeTab === 'changes' && (
          <TenantChangeRequestsTab
            tenantId={tenantId}
            onApplied={() => {
              tenant.reload();
              changeRequests.reload();
            }}
          />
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
  );
}
