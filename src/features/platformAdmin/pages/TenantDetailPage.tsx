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
  Timeline,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate } from '@/shared/utils/formatMoney';

import {
  platformApi,
  ActionFeedbackAlert,
  OnboardingProgressPanel,
  onboardingStep,
  tenantChangeApi,
  TenantFeatureSettingsPanel,
  tenantStatus,
  platformErrorMessage,
  subscriptionStatus,
  useResourceAction,
} from '@/features/platform';
import { usePaymentAutoRefresh } from '@/features/payment';
import { AdminLegalPanel } from '../components/AdminLegalPanel';
import { TaxRegistryCheck } from '@/features/company';
import { TenantChangeRequestsTab } from '../components/TenantChangeReview';
import { TenantSitePanel } from '../components/TenantSitePanel';
import { TenantStoragePanel } from '../components/TenantStoragePanel';
import type { OnboardingProgress, TenantLifecycleAction } from '@/features/platform';
import { LIFECYCLE_COPY, lifecycleActions, suspensionCause } from '../model/tenantLifecycle';
import { TenantLifecycleDialog } from '../components/TenantLifecycleDialog';
import { TenantLifecycleTab } from '../components/TenantLifecycleTab';
import { platformPaths } from '../platformPaths';
import { TenantDetailTabs, type TenantDetailTab } from '../components/TenantDetailTabs';
import { TenantBillingTab } from '../components/TenantBillingPanels';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

type PendingAction = TenantLifecycleAction | 'provision';

/** The tab a link asks for with `?tab=`; overview and history open by default. */
function linkedTab(requested: string | null): TenantDetailTab | null {
  return requested === 'billing' ||
    requested === 'changes' ||
    requested === 'legal' ||
    requested === 'features' ||
    requested === 'staff' ||
    requested === 'lifecycle'
    ? requested
    : null;
}

/** Where the Super Admin finds the task, or the facts, of the current setup step. */
function onboardingTaskOf(
  progress: OnboardingProgress | null | undefined,
): { tab: TenantDetailTab; label: string } | null {
  switch (progress?.step) {
    case 'AWAITING_REVIEW':
      return { tab: 'legal', label: 'Xem và duyệt hồ sơ' };
    case 'NEEDS_SUPPLEMENT':
    case 'DOCUMENTS_REJECTED':
      return { tab: 'legal', label: 'Xem hồ sơ' };
    case 'AWAITING_PAYMENT':
      return { tab: 'billing', label: 'Xem gói và hóa đơn' };
    default:
      return null;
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
  const lifecycleLoader = useCallback(
    (signal: AbortSignal) => platformApi.tenantLifecycle(tenantId, signal),
    [tenantId],
  );
  const lifecycle = useAsyncResource(lifecycleLoader);
  const reloadTenant = tenant.reload;
  const reloadLifecycle = lifecycle.reload;
  const reload = useCallback(() => {
    reloadTenant();
    reloadLifecycle();
  }, [reloadTenant, reloadLifecycle]);
  const action = useResourceAction(reload);
  const [pending, setPending] = useState<PendingAction | null>(null);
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
  // The activation runs on the server: show its end, or the retry once it is late, without a manual reload.
  usePaymentAutoRefresh(reload, {
    enabled: data?.status === 'PROVISIONING',
    busy: tenant.status === 'loading' || action.pending,
  });

  async function completeProvisioning() {
    await action.execute((signal) => platformApi.completeProvisioning(tenantId, signal), {
      success: 'Hiệp hội đã được kích hoạt.',
      errors: {
        conflict:
          'Chưa kích hoạt được vì còn bước chuẩn bị chưa xong. Khoản đã thanh toán vẫn được giữ và hệ thống tiếp tục tự thử lại.',
      },
    });
    setPending(null);
  }

  async function changeLifecycle(step: TenantLifecycleAction, reason: string) {
    if (!data) return;
    const done = await action.execute(
      (signal) => platformApi.changeTenantLifecycle(tenantId, step, data.version, reason, signal),
      { success: LIFECYCLE_COPY[step].success },
    );
    // A refused step keeps its dialog open, so the reason of the refusal shows where it was asked.
    if (done) setPending(null);
  }

  function open(next: PendingAction) {
    action.setFeedback(null);
    // Votes, events and money may have changed since the page opened.
    reloadLifecycle();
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
          <StatusBadge
            {...tenantStatus(item.toStatus, item.fromStatus === 'PENDING' ? null : undefined)}
          />
        </span>
      ),
      meta: formatDateTime(item.changedAt),
      description: item.reason ?? undefined,
    }));

  // One visible next step for the current status; risky or rare actions sit in the menu.
  const steps = lifecycleActions(data, lifecycle.data);
  const primary: { key: PendingAction; label: string } | null =
    data.onboarding?.step === 'ACTIVATION_DELAYED'
      ? { key: 'provision', label: 'Thử kích hoạt lại' }
      : steps.primary
        ? { key: steps.primary, label: LIFECYCLE_COPY[steps.primary].label }
        : null;
  const menu: ActionMenuItem[] = steps.menu.map((step) => {
    const { label, confirm } = LIFECYCLE_COPY[step];
    return {
      key: step,
      label,
      ...(confirm === 'danger' || confirm === 'warning' ? { tone: confirm } : {}),
      onSelect: () => open(step),
    };
  });
  const lifecycleStep = pending && pending !== 'provision' ? pending : null;
  const attention =
    (lifecycle.data?.unappliedPayments.length ?? 0) +
    (data.status === 'SUSPENDED' ? (lifecycle.data?.blockers.length ?? 0) : 0);
  const suspension =
    data.status === 'SUSPENDED' && lifecycle.data
      ? suspensionCause(data, lifecycle.data.suspendedByDossier)
      : null;
  const subscription = data.currentSubscription;
  const initialPaymentVerified = !!subscription?.billingInvoiceId;
  const canProvisionStorage =
    (data.status === 'PROVISIONING' && initialPaymentVerified) ||
    ((data.status === 'ACTIVE' || data.status === 'SUSPENDED') && !!data.activatedAt);
  const displayName = data.profile?.displayName;
  const status = data.onboarding
    ? onboardingStep(data.onboarding)
    : tenantStatus(data.status, data.activatedAt);
  const onboardingTask = onboardingTaskOf(data.onboarding);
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
              <StatusBadge label={status.label} tone={status.tone} />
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
          <ActionFeedbackAlert feedback={lifecycleStep ? null : action.feedback} />
          {suspension ? (
            <Alert
              tone="warning"
              title={`Đang tạm đình chỉ${lifecycle.data?.suspendedAt ? ` từ ${formatDateTime(lifecycle.data.suspendedAt)}` : ''}`}
            >
              {suspension.source}.{suspension.reason ? ` Lý do: ${suspension.reason}` : ''}
            </Alert>
          ) : null}
          {data.onboarding ? (
            <OnboardingProgressPanel
              progress={data.onboarding}
              viewer="admin"
              action={
                onboardingTask && onboardingTask.tab !== activeTab ? (
                  <Button variant="outline" onClick={() => setActiveTab(onboardingTask.tab)}>
                    {onboardingTask.label}
                  </Button>
                ) : null
              }
            />
          ) : null}
        </>
      }
      dialogs={
        <>
          <ConfirmDialog
            open={pending === 'provision'}
            title="Thử kích hoạt lại hiệp hội?"
            description="Hiệp hội đã thanh toán nhưng chưa kích hoạt xong. Hệ thống sẽ thử lại ngay, không thu thêm tiền. Sau khi kích hoạt, Quản trị hiệp hội được cấp quyền vào hiệp hội."
            confirmLabel="Thử kích hoạt lại"
            confirmVariant="primary"
            busy={action.pending}
            onCancel={() => setPending(null)}
            onConfirm={() => void completeProvisioning()}
          />
          {lifecycleStep ? (
            <TenantLifecycleDialog
              key={lifecycleStep}
              action={lifecycleStep}
              tenant={data}
              lifecycle={lifecycle.data ?? null}
              error={action.feedback?.message ?? null}
              busy={action.pending}
              onCancel={() => {
                setPending(null);
                action.setFeedback(null);
              }}
              onConfirm={(reason) => void changeLifecycle(lifecycleStep, reason)}
            />
          ) : null}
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
          { id: 'lifecycle', label: 'Vòng đời & đối soát', count: attention || undefined },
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
            onChanged={reload}
          />
        )}

        {activeTab === 'features' && (
          <div className="min-w-0 lg:h-full">
            <TenantFeatureSettingsPanel key={tenantId} tenantId={tenantId} manage />
          </div>
        )}

        {activeTab === 'lifecycle' && (
          <TenantLifecycleTab
            tenant={data}
            lifecycle={lifecycle.data ?? null}
            error={lifecycle.error}
            onReload={reload}
          />
        )}

        {activeTab === 'legal' && (
          <AdminLegalPanel
            tenantId={tenantId}
            initialCase={supportQuery.get('case')}
            onChanged={reload}
          />
        )}

        {activeTab === 'changes' && (
          <TenantChangeRequestsTab
            tenantId={tenantId}
            onApplied={() => {
              reload();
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
