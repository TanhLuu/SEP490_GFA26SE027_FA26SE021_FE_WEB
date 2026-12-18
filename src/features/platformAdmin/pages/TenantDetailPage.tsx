import { BrandImage } from '@/shared/ui/BrandImage';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { ActionMenu, type ActionMenuItem } from '@/shared/ui/ActionMenu';
import { FillPageArea, ScrollPanel } from '@/shared/ui/ScrollPanel';
import { InfoGroup, type InfoItem } from '@/shared/ui/InfoGroup';

import { useCallback, useState } from 'react';
import { TenantStaffPanel } from '@/features/accessControl';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  ErrorBlock,
  Icon,
  LoadingBlock,
  Panel,
  StatusBadge,
  TextField,
  Timeline,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate } from '@/shared/utils/formatMoney';
import { hasControlCharacters } from '@/shared/validation/controlCharacters';

import {
  platformApi,
  ActionFeedbackAlert,
  tenantChangeApi,
  TenantFeatureSettingsPanel,
  tenantStatus,
  platformErrorMessage,
  subscriptionStatus,
  useResourceAction,
} from '@/features/platform';
import { AdminLegalPanel } from '../components/AdminLegalPanel';
import { TaxRegistryCheck } from '@/features/company';
import { TenantChangeRequestsTab } from '../components/TenantChangeReview';
import { TenantSitePanel } from '../components/TenantSitePanel';
import { TenantStoragePanel } from '../components/TenantStoragePanel';
import type { TenantStatus } from '@/features/platform';
import { platformPaths } from '../platformPaths';
import { TenantDetailTabs, type TenantDetailTab } from '../components/TenantDetailTabs';
import { TenantBillingTab } from '../components/TenantBillingPanels';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

type LifecycleAction = 'reactivate' | 'close';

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
  close: {
    label: 'Đóng hiệp hội',
    title: 'Đóng hiệp hội?',
    description:
      'Hiệp hội dừng hoạt động ngay và quản trị hiệp hội mất quyền truy cập. Super Admin có thể kích hoạt lại để đăng ký hoặc gia hạn gói.',
    danger: true,
  },
};

/**
 * Lifecycle actions offered per tenant status (Tenant domain transitions). Closing is one step; CLOSING is only left
 * by the former two-step closing and can still be closed.
 */
function availableActions(status: TenantStatus): LifecycleAction[] {
  switch (status) {
    case 'ACTIVE':
    case 'SUSPENDED':
    case 'CLOSING':
      return ['close'];
    case 'CLOSED':
      return ['reactivate'];
    default:
      return [];
  }
}

type PendingAction = LifecycleAction | 'provision' | 'suspend' | 'restore';

const SUSPENSION = {
  suspend: {
    label: 'Tạm đình chỉ',
    title: 'Tạm đình chỉ hiệp hội?',
    description:
      'Tạm dừng nghiệp vụ của hiệp hội. Quản trị hiệp hội vẫn đăng nhập để xem lý do và gửi hỗ trợ; dữ liệu, hóa đơn và thời hạn gói được giữ nguyên.',
  },
  restore: {
    label: 'Khôi phục hoạt động',
    title: 'Khôi phục hoạt động hiệp hội?',
    description:
      'Nghiệp vụ chỉ sử dụng được khi gói nền tảng còn hiệu lực; tài khoản bị khóa không tự mở lại.',
  },
} as const;

/** The tab a link asks for with `?tab=`; overview and history open by default. */
function linkedTab(requested: string | null): TenantDetailTab | null {
  return requested === 'billing' ||
    requested === 'changes' ||
    requested === 'legal' ||
    requested === 'features' ||
    requested === 'staff'
    ? requested
    : null;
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
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [reason, setReason] = useState('');
  const [supportQuery] = useSearchParams();
  const { key: navigationKey } = useLocation();
  const requestedTab = linkedTab(supportQuery.get('tab'));
  const [activeTab, setActiveTab] = useState<TenantDetailTab>(requestedTab ?? 'overview');
  // A link followed while this page is open (a notification, the overview) still opens its tab.
  const [seenNavigation, setSeenNavigation] = useState(navigationKey);
  if (seenNavigation !== navigationKey) {
    setSeenNavigation(navigationKey);
    if (requestedTab) setActiveTab(requestedTab);
  }

  const data = tenant.data;

  async function confirm() {
    if (!pending || !data) return;
    if (pending === 'provision') {
      await action.execute((signal) => platformApi.completeProvisioning(tenantId, signal), {
        success: 'Đã hoàn tất khởi tạo hiệp hội.',
        errors: {
          conflict:
            'Chưa đủ điều kiện hoàn tất khởi tạo (cần kỳ đầu đã thanh toán, hồ sơ hiệp hội và bước chuẩn bị quyền IAM đã đồng bộ). Dữ liệu đã được tải lại.',
        },
      });
    } else if (pending === 'suspend' || pending === 'restore') {
      const done = await action.execute(
        (signal) =>
          platformApi.tenantSuspension(tenantId, pending, data.version, reason.trim(), signal),
        {
          success:
            pending === 'suspend'
              ? 'Đã tạm đình chỉ hiệp hội.'
              : 'Đã khôi phục hoạt động hiệp hội.',
        },
      );
      if (!done) return;
    } else {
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
    }
    setPending(null);
  }

  function open(next: PendingAction) {
    setReason('');
    setPending(next);
  }

  if (tenant.status === 'error' && !data) {
    return (
      <div className="mx-auto w-full max-w-[1280px]">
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
      <div className="mx-auto w-full max-w-[1280px]">
        <Panel flush>
          <LoadingBlock />
        </Panel>
      </div>
    );
  }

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

  // One visible next step for the current status; risky or rare actions sit in the menu.
  const primary: { key: PendingAction; label: string } | null =
    data.status === 'PROVISIONING' && !!data.currentSubscription?.billingInvoiceId
      ? { key: 'provision', label: 'Hoàn tất khởi tạo' }
      : data.status === 'SUSPENDED'
        ? { key: 'restore', label: SUSPENSION.restore.label }
        : data.status === 'CLOSED'
          ? { key: 'reactivate', label: LIFECYCLE.reactivate.label }
          : null;
  const menu: ActionMenuItem[] = [
    ...(data.status === 'ACTIVE'
      ? [
          {
            key: 'suspend',
            label: 'Tạm đình chỉ hiệp hội',
            tone: 'warning' as const,
            onSelect: () => open('suspend'),
          },
        ]
      : []),
    ...availableActions(data.status)
      .filter((item) => item !== 'reactivate')
      .map((item) => ({
        key: item,
        label: LIFECYCLE[item].label,
        tone: 'danger' as const,
        onSelect: () => open(item),
      })),
  ];
  const lifecycleCopy =
    pending && pending !== 'provision' && pending !== 'suspend' && pending !== 'restore'
      ? LIFECYCLE[pending]
      : null;
  const suspension = pending === 'suspend' || pending === 'restore' ? SUSPENSION[pending] : null;
  const reasonValid = !!reason.trim() && reason.length <= 500 && !hasControlCharacters(reason);
  const subscription = data.currentSubscription;
  const initialPaymentVerified = !!subscription?.billingInvoiceId;
  const canProvisionStorage =
    (data.status === 'PROVISIONING' && initialPaymentVerified) ||
    ((data.status === 'ACTIVE' || data.status === 'SUSPENDED') && !!data.activatedAt);
  const displayName = data.profile?.displayName;
  const initial = (data.profile?.shortName || data.legalName).trim().slice(0, 2).toUpperCase();

  return (
    <ManagementWorkspace
      className="sa-tenant-workspace sa-tenant-detail"
      category="Hồ sơ hiệp hội"
      icon="association"
      header={
        <section
          aria-labelledby="tenant-detail-title"
          className="flex flex-wrap items-center gap-3 rounded-[14px] border border-border bg-surface px-4 py-3"
        >
          <Link
            to={platformPaths.tenants}
            aria-label="Quay lại danh sách hiệp hội"
            title="Danh sách hiệp hội"
            className="inline-grid size-9 shrink-0 place-items-center rounded-[10px] text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
          >
            <Icon name="chevronLeft" className="h-5 w-5" />
          </Link>
          {data.branding?.logoUrl ? (
            <BrandImage
              src={data.branding.logoUrl}
              authenticated
              alt={`Logo ${data.legalName}`}
              className="size-10 shrink-0 rounded-[10px] border border-border bg-surface object-contain p-0.5"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-sm font-bold text-primary"
            >
              {initial}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1
                id="tenant-detail-title"
                className="truncate text-lg leading-6 font-semibold text-fg"
              >
                {data.legalName}
              </h1>
              <StatusBadge {...tenantStatus(data.status)} />
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-fg-secondary">
              {displayName && displayName !== data.legalName ? (
                <>
                  <span className="truncate">{displayName}</span>
                  <span aria-hidden="true">·</span>
                </>
              ) : null}
              <span className="font-mono text-xs">{data.tenantCode}</span>
              <span aria-hidden="true">·</span>
              <span>
                {subscription
                  ? `Gói ${subscriptionStatus(subscription.status, initialPaymentVerified, 'INITIAL').label.toLowerCase()} đến ${formatDate(subscription.endsAt)}`
                  : 'Chưa có kỳ đăng ký hiệu lực'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ActionMenu items={menu} />
            {primary ? (
              <Button variant="primary" onClick={() => open(primary.key)}>
                {primary.label}
              </Button>
            ) : null}
          </div>
        </section>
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
          {data.status === 'PROVISIONING' && initialPaymentVerified ? (
            <Alert tone="info">
              Kỳ đầu đã được thanh toán. Hệ thống tự hoàn tất khởi tạo khi đủ điều kiện; bạn có thể
              kích hoạt thủ công với cùng điều kiện kiểm tra.
            </Alert>
          ) : null}
          {data.status === 'PROVISIONING' && !initialPaymentVerified ? (
            <Alert tone="warning">
              Chưa có xác nhận thanh toán kỳ đầu. Hiệp hội chưa đủ điều kiện khởi tạo và kích hoạt.
            </Alert>
          ) : null}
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
          <ConfirmDialog
            open={suspension !== null}
            title={suspension?.title ?? ''}
            description={suspension?.description}
            confirmLabel={suspension?.label ?? ''}
            confirmVariant={pending === 'suspend' ? 'warning' : 'primary'}
            confirmDisabled={!reasonValid}
            busy={action.pending}
            onCancel={() => setPending(null)}
            onConfirm={() => void confirm()}
          >
            <TextField
              label={pending === 'suspend' ? 'Lý do tạm đình chỉ' : 'Lý do khôi phục'}
              required
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </ConfirmDialog>
        </>
      }
    >
      <TenantDetailTabs
        active={activeTab}
        onSelect={setActiveTab}
        tabs={[
          { id: 'overview', label: 'Tổng quan' },
          { id: 'billing', label: 'Gói & hóa đơn' },
          { id: 'features', label: 'Quyền tính năng' },
          { id: 'staff', label: 'Nhân sự' },
          { id: 'legal', label: 'Hồ sơ pháp lý' },
          { id: 'changes', label: 'Yêu cầu thay đổi', count: changeRequests.data?.length },
          { id: 'history', label: 'Lịch sử trạng thái', count: history.length },
        ]}
      />
      {/* Each tab fills the rest of the screen; long content scrolls inside its own panel. */}
      <FillPageArea
        role="tabpanel"
        id="sa-tenant-tab-panel"
        aria-labelledby={`sa-tenant-${activeTab}-tab`}
        tabIndex={0}
        className="flex flex-col focus-visible:outline-none"
      >
        {activeTab === 'overview' && (
          <div className="grid gap-4 lg:h-full lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[minmax(0,1fr)]">
            <ScrollPanel title="Thông tin hiệp hội">
              <div className="flex flex-col gap-5">
                <InfoGroup
                  title="Hồ sơ"
                  items={[
                    ['Tên pháp lý', data.legalName],
                    ['Mã số thuế', data.taxId || 'Chưa cập nhật'],
                    ['Tên hiển thị', data.profile?.displayName],
                    ['Tên viết tắt', data.profile?.shortName],
                    ['Mã hiệp hội', data.tenantCode],
                  ]}
                />
                {data.taxId ? (
                  <TaxRegistryCheck
                    key={data.taxId}
                    taxId={data.taxId}
                    legalName={data.legalName}
                    address={data.profile?.addressText ?? ''}
                  />
                ) : null}
                <InfoGroup
                  title="Liên hệ"
                  items={[
                    ['Email', data.profile?.contactEmail],
                    ['Số điện thoại', data.profile?.contactPhone],
                    ['Địa chỉ', data.profile?.addressText, true],
                  ]}
                />
                <InfoGroup
                  title="Mốc thời gian"
                  items={[
                    [
                      'Kỳ đăng ký hiện tại',
                      subscription
                        ? `${formatDate(subscription.startsAt)} – ${formatDate(subscription.endsAt)}`
                        : 'Chưa có kỳ hiệu lực',
                    ],
                    ['Tạo trên hệ thống', formatDateTime(data.createdAt)],
                    ['Khởi tạo', formatDateTime(data.provisionedAt)],
                    ['Kích hoạt', formatDateTime(data.activatedAt)],
                    ...(data.closedAt ? [['Đóng', formatDateTime(data.closedAt)] as InfoItem] : []),
                  ]}
                />
              </div>
            </ScrollPanel>
            <div className="flex min-w-0 flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:[scrollbar-width:thin]">
              <TenantSitePanel key={`${tenantId}:${data.status}`} tenantId={tenantId} />
              <TenantStoragePanel tenantId={tenantId} canProvision={canProvisionStorage} />
            </div>
          </div>
        )}

        {activeTab === 'billing' && (
          <TenantBillingTab
            tenantId={tenantId}
            subscriptionId={supportQuery.get('subscriptionId')}
          />
        )}

        {activeTab === 'features' && (
          <div className="min-w-0 lg:h-full">
            <TenantFeatureSettingsPanel key={tenantId} tenantId={tenantId} manage />
          </div>
        )}

        {activeTab === 'legal' && (
          <AdminLegalPanel
            tenantId={tenantId}
            initialCase={supportQuery.get('case')}
            onChanged={tenant.reload}
          />
        )}

        {activeTab === 'changes' && (
          <TenantChangeRequestsTab
            tenantId={tenantId}
            onApplied={() => {
              tenant.reload();
              changeRequests.reload();
            }}
          />
        )}

        {activeTab === 'staff' ? <TenantStaffPanel tenantId={tenantId} /> : null}

        {activeTab === 'history' && (
          <ScrollPanel
            title="Lịch sử thay đổi trạng thái"
            description={
              history.length ? `${history.length} lần thay đổi, mới nhất ở trên.` : undefined
            }
            className="lg:h-full"
          >
            {history.length === 0 ? (
              <p className="text-sm text-fg-secondary">Chưa có thay đổi trạng thái nào.</p>
            ) : (
              <Timeline label="Lịch sử trạng thái" entries={history} />
            )}
          </ScrollPanel>
        )}
      </FillPageArea>
    </ManagementWorkspace>
  );
}
