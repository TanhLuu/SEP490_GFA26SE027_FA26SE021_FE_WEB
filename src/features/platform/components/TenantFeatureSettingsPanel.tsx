import { Fragment, useCallback, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  DataTable,
  ErrorBlock,
  LoadingBlock,
  Panel,
  StatusBadge,
  TEXT_LINK_CLASS,
  buttonClassName,
} from '@/shared/ui';
import { StatusSwitch } from '@/shared/ui/ListToolbar';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { SideSheet } from '@/shared/ui/SideSheet';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate } from '@/shared/utils/formatMoney';
import { platformApi } from '../api/platformApi';
import type { EffectiveFeature } from '../model/contracts';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';

function CurrentPackage({ tenantId }: { tenantId: string }) {
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [term, limits] = await Promise.all([
        platformApi.currentSubscription(tenantId, signal),
        platformApi.quotasForTenant(tenantId, signal),
      ]);
      const plan = await platformApi.adminPlanDetail(term.planVersion.planId, signal);
      return { term, limits, plan };
    },
    [tenantId],
  );
  const resource = useAsyncResource(load);
  if (resource.status === 'error')
    return <ErrorBlock error={resource.error} onRetry={resource.reload} />;
  if (!resource.data) return <LoadingBlock rows={2} />;
  const { term, limits, plan } = resource.data;
  return (
    <div className="space-y-3">
      <div>
        <p className="font-semibold text-fg">
          {plan.name} · Phiên bản {term.planVersion.versionNo}
        </p>
        <p className="mt-0.5 text-[13px] text-fg-secondary tabular-nums">
          Hiệu lực {formatDate(term.startsAt)} – {formatDate(term.endsAt)}
        </p>
      </div>
      {limits.quotas.length > 0 ? (
        <ul aria-label="Hạn mức của gói" className="divide-y divide-border border-t border-border">
          {limits.quotas.map((quota) => (
            <li key={quota.quotaId} className="py-2.5">
              <p className="text-[13px] text-fg-secondary">{quota.name}</p>
              <p className="text-sm font-semibold text-fg tabular-nums">
                {quota.limitValue.toLocaleString('vi-VN')} {quota.unit}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-caption text-fg-secondary">Gói không khai báo hạn mức riêng.</p>
      )}
    </div>
  );
}

/** SA manages one association; tenant accounts use the same table strictly as a read-only view.
 * Read-only view: `detail` is the body of a feature's "Xem chi tiết" sheet, or null when there is nothing
 * more to show; the links lead to what the association can do about a feature it does not have. */
export function TenantFeatureSettingsPanel({
  tenantId,
  manage = false,
  detail,
  packageHref,
  supportHref,
}: {
  tenantId: string;
  manage?: boolean;
  detail?: (feature: EffectiveFeature) => ReactNode;
  packageHref?: string;
  supportHref?: string;
}) {
  const [opened, setOpened] = useState<EffectiveFeature | null>(null);
  const { accessContext } = useAuth();
  const admin =
    accessContext.status === 'resolved' &&
    accessContext.role === 'SUPER_ADMIN' &&
    accessContext.scopeType === 'PLATFORM';
  const tenantReader =
    accessContext.status === 'resolved' &&
    accessContext.scopeType === 'TENANT' &&
    accessContext.scopeId === tenantId &&
    (accessContext.role === 'ASSOCIATION_ADMIN' ||
      (accessContext.role === 'CUSTOM' &&
        accessContext.permissions.includes('TENANT_FEATURE_READ')));
  const allowed = manage ? admin : tenantReader;
  const canManage = manage && admin;
  const load = useCallback(
    (signal: AbortSignal) => {
      if (!allowed) return Promise.resolve(null);
      return canManage
        ? platformApi.adminFeatureSettings(tenantId, signal)
        : platformApi.featureSettings(tenantId, signal);
    },
    [allowed, canManage, tenantId],
  );
  const resource = useAsyncResource(load);
  const action = useResourceAction(resource.reload);

  async function toggle(feature: EffectiveFeature) {
    if (
      !canManage ||
      !resource.data?.tenantOperational ||
      !feature.platformEnabled ||
      feature.source === 'BASIC'
    )
      return;
    const enabled = !feature.tenantEnabled;
    await action.execute(
      (signal) => platformApi.setAdminFeatureSetting(tenantId, feature.code, enabled, signal),
      {
        success: `Đã ${enabled ? 'bật' : 'tắt'} “${feature.name}” cho hiệp hội này.`,
        errors: {
          conflict: 'Hiệp hội hoặc gói đã thay đổi. Vui lòng kiểm tra dữ liệu vừa tải lại.',
        },
      },
    );
  }

  if (!allowed) return <Alert tone="warning">Bạn không có quyền truy cập phần này.</Alert>;
  if (resource.status === 'error')
    // 409 means only one thing here: no package is in effect. Trying again cannot help the association.
    return resource.error.status === 409 && packageHref ? (
      <Alert
        tone="warning"
        title="Hiệp hội chưa có gói nền tảng đang hiệu lực"
        action={
          <Link to={packageHref} className={buttonClassName('primary')}>
            Xem gói nền tảng
          </Link>
        }
      >
        Các tính năng dùng lại được khi hiệp hội có gói.
      </Alert>
    ) : (
      <ErrorBlock
        error={resource.error}
        message={platformErrorMessage(resource.error, {
          conflict: 'Hiệp hội chưa có gói nền tảng đang hiệu lực. Vui lòng kiểm tra gói.',
        })}
        onRetry={resource.reload}
      />
    );
  if (!resource.data || resource.data.tenantId !== tenantId) return <LoadingBlock rows={3} />;
  const settings = resource.data;
  const usage = (row: EffectiveFeature) =>
    row.operationalEnabled
      ? 'Đang hoạt động'
      : !row.platformEnabled
        ? 'Không thuộc gói'
        : !row.tenantEnabled
          ? 'Nền tảng đã tắt'
          : 'Tạm ngừng';

  // Super Admin: the package on the left, one switch per feature on the right; each side scrolls.
  if (canManage)
    return (
      <div className="grid gap-4 lg:h-full lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        <ScrollPanel
          title="Gói hiện tại"
          description={`Cập nhật lúc ${formatDateTime(settings.evaluatedAt)}`}
        >
          {settings.tenantOperational ? (
            <CurrentPackage key={tenantId} tenantId={tenantId} />
          ) : (
            <p className="text-sm text-fg-secondary">
              Hiệp hội chưa hoạt động; các tính năng tạm ngừng và chưa thể thay đổi.
            </p>
          )}
        </ScrollPanel>
        <ScrollPanel
          title="Quyền tính năng"
          description="Chỉ áp dụng cho hiệp hội này, trong phạm vi gói; không đổi quyền lợi gốc của gói."
          bodyClassName="p-0"
        >
          {action.feedback?.tone === 'danger' || !settings.tenantOperational ? (
            <div className="flex flex-col gap-2 border-b border-border px-5 py-3">
              {action.feedback?.tone === 'danger' ? (
                <ActionFeedbackAlert feedback={action.feedback} />
              ) : null}
              {!settings.tenantOperational ? (
                <Alert tone="warning">
                  Hiệp hội chưa hoạt động. Các tính năng tạm ngừng và chưa thể thay đổi.
                </Alert>
              ) : null}
            </div>
          ) : null}
          <ul aria-label="Tính năng của hiệp hội" className="divide-y divide-border">
            {settings.features.map((row) => (
              <li key={row.featureId} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">{row.name}</p>
                  <p
                    className={`text-xs ${row.operationalEnabled ? 'text-success' : 'text-fg-muted'}`}
                  >
                    {usage(row)}
                  </p>
                </div>
                {row.source === 'BASIC' ? (
                  <span className="text-xs font-medium text-fg-muted">Bắt buộc</span>
                ) : !row.platformEnabled ? (
                  <span className="text-xs font-medium text-fg-muted">Không thuộc gói</span>
                ) : (
                  <StatusSwitch
                    checked={row.tenantEnabled}
                    label={`Cho phép ${row.name}`}
                    disabled={action.pending || !settings.tenantOperational}
                    onChange={() => void toggle(row)}
                  />
                )}
              </li>
            ))}
          </ul>
        </ScrollPanel>
      </div>
    );

  const help = [
    ...(packageHref ? [{ to: packageHref, label: 'xem gói nền tảng' }] : []),
    ...(supportHref ? [{ to: supportHref, label: 'liên hệ hỗ trợ' }] : []),
  ];
  // Next step of a feature the association cannot use, otherwise its detail when there is one.
  const nextStep = (row: EffectiveFeature) => {
    const link = !row.platformEnabled
      ? { to: packageHref, label: 'Xem gói nền tảng' }
      : !row.tenantEnabled
        ? { to: supportHref, label: 'Liên hệ hỗ trợ' }
        : null;
    if (link)
      return link.to ? (
        <Link
          to={link.to}
          aria-label={`${link.label} để dùng ${row.name}`}
          className={buttonClassName('outline')}
        >
          {link.label}
        </Link>
      ) : null;
    return detail?.(row) ? (
      <Button
        variant="outline"
        aria-label={`Xem chi tiết ${row.name}`}
        onClick={() => setOpened(row)}
      >
        Xem chi tiết
      </Button>
    ) : null;
  };
  return (
    <Panel title="Tính năng được cấp">
      <div className="space-y-5">
        <p className="text-body text-fg-secondary">
          Tính năng được dùng do gói nền tảng và quản trị nền tảng quyết định.
          {help.length > 0 ? ' Cần thay đổi, hãy ' : null}
          {help.map((link, index) => (
            <Fragment key={link.to}>
              {index > 0 ? ' hoặc ' : null}
              <Link to={link.to} className={TEXT_LINK_CLASS}>
                {link.label}
              </Link>
            </Fragment>
          ))}
          {help.length > 0 ? '.' : null}
        </p>
        <ActionFeedbackAlert feedback={action.feedback} />
        {!settings.tenantOperational ? (
          <Alert tone="warning">Hiệp hội đang tạm đình chỉ nên các tính năng tạm ngừng.</Alert>
        ) : null}
        <DataTable<EffectiveFeature>
          caption="Tính năng của hiệp hội"
          rows={settings.features}
          rowKey={(row) => row.featureId}
          columns={[
            { header: 'Tính năng', cell: (row) => <span className="font-medium">{row.name}</span> },
            {
              header: 'Gói cho phép',
              cell: (row) => (
                <StatusBadge
                  label={row.platformEnabled ? 'Có' : 'Không'}
                  tone={row.platformEnabled ? 'success' : 'neutral'}
                />
              ),
            },
            {
              header: 'Trạng thái sử dụng',
              cell: (row) => (
                <StatusBadge
                  label={usage(row)}
                  tone={row.operationalEnabled ? 'success' : 'neutral'}
                />
              ),
            },
            { header: '', align: 'right', cell: nextStep },
          ]}
        />
        <p className="text-caption text-fg-muted">
          Cập nhật lúc {formatDateTime(settings.evaluatedAt)}
        </p>
      </div>
      {detail ? (
        <SideSheet
          open={opened !== null}
          onClose={() => setOpened(null)}
          eyebrow="Tính năng được cấp"
          title={opened?.name ?? ''}
          subtitle={opened ? usage(opened) : undefined}
        >
          {opened ? detail(opened) : null}
        </SideSheet>
      ) : null}
    </Panel>
  );
}
