import { useCallback } from 'react';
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
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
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
    <div className="space-y-3 border-b border-border pb-5">
      <p className="font-semibold text-fg">
        {plan.name} · Phiên bản {term.planVersion.versionNo}
      </p>
      <p className="text-caption text-fg-secondary">
        Hiệu lực: {formatDateTime(term.startsAt)} – {formatDateTime(term.endsAt)}
      </p>
      {limits.quotas.length > 0 ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          {limits.quotas.map((quota) => (
            <div key={quota.quotaId} className="flex justify-between gap-3 text-body">
              <dt className="text-fg-secondary">{quota.name}</dt>
              <dd className="font-medium">
                {quota.limitValue.toLocaleString('vi-VN')} {quota.unit}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-caption text-fg-secondary">Gói không khai báo hạn mức riêng.</p>
      )}
    </div>
  );
}

/** SA manages one association; tenant accounts use the same table strictly as a read-only view. */
export function TenantFeatureSettingsPanel({
  tenantId,
  manage = false,
}: {
  tenantId: string;
  manage?: boolean;
}) {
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
    return (
      <ErrorBlock
        error={resource.error}
        message={platformErrorMessage(resource.error, {
          conflict:
            'Hiệp hội chưa có gói đang có hiệu lực. Vui lòng kiểm tra mục Gói dịch vụ & Hóa đơn.',
        })}
        onRetry={resource.reload}
      />
    );
  if (!resource.data || resource.data.tenantId !== tenantId) return <LoadingBlock rows={3} />;
  const settings = resource.data;
  return (
    <Panel title={canManage ? 'Quyền tính năng' : 'Tính năng được cấp'}>
      <div className="space-y-5">
        <p className="text-body text-fg-secondary">
          {canManage
            ? 'Chỉ áp dụng cho hiệp hội đang chọn. SA quản lý tính năng trong phạm vi gói; không thay đổi quyền lợi gốc của gói.'
            : 'Quyền sử dụng do gói dịch vụ và quản trị nền tảng quyết định. Liên hệ hỗ trợ khi cần thay đổi.'}
        </p>
        <ActionFeedbackAlert feedback={action.feedback} />
        {!settings.tenantOperational ? (
          <Alert tone="warning">
            Hiệp hội chưa hoạt động. Các tính năng tạm ngừng và chưa thể thay đổi.
          </Alert>
        ) : null}
        {canManage && settings.tenantOperational ? (
          <CurrentPackage key={tenantId} tenantId={tenantId} />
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
                  label={
                    row.operationalEnabled
                      ? 'Đang hoạt động'
                      : !row.platformEnabled
                        ? 'Không thuộc gói'
                        : !row.tenantEnabled
                          ? 'SA đã tắt'
                          : 'Tạm ngừng'
                  }
                  tone={row.operationalEnabled ? 'success' : 'neutral'}
                />
              ),
            },
            ...(canManage
              ? [
                  {
                    header: 'SA cho phép',
                    align: 'right' as const,
                    cell: (row: EffectiveFeature) =>
                      row.source === 'BASIC' ? (
                        <span className="text-caption text-fg-muted">Bắt buộc</span>
                      ) : !row.platformEnabled ? (
                        <span className="text-caption text-fg-muted">Không thuộc gói</span>
                      ) : (
                        <Button
                          role="switch"
                          aria-checked={row.tenantEnabled}
                          aria-label={`Cho phép ${row.name}`}
                          variant={row.tenantEnabled ? 'primary' : 'outline'}
                          disabled={action.pending || !settings.tenantOperational}
                          onClick={() => void toggle(row)}
                        >
                          {row.tenantEnabled ? 'Đang bật' : 'Đã tắt'}
                        </Button>
                      ),
                  },
                ]
              : []),
          ]}
        />
        <p className="text-caption text-fg-muted">
          Đánh giá lúc {formatDateTime(settings.evaluatedAt)}
        </p>
      </div>
    </Panel>
  );
}
