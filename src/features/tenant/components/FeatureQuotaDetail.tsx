import { useCallback, type ReactElement, type ReactNode } from 'react';
import { useAuth } from '@/core/auth';
import { entitlementSourceLabel, platformApi, type EffectiveFeature } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { LoadingBlock } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { usageApi } from '../api/usageApi';
import { LIVE_USAGE_QUOTAS, quotaCodesOf, type LiveUsageQuota } from '../model/featureQuotas';
import { useTenantPermission } from '../model/useTenantPermission';
import { WorkspaceError } from './WorkspaceStates';

const number = (value: number) => value.toLocaleString('vi-VN');
const limitText = (value: number | null) =>
  value === null ? 'Chưa cấu hình giới hạn' : number(value);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h3 className="text-[12.5px] font-semibold text-fg-secondary">{title}</h3>
      {children}
    </section>
  );
}

function Quotas({ tenantId, codes }: { tenantId: string; codes: readonly string[] }) {
  const load = useCallback(
    (signal: AbortSignal) => platformApi.quotasForTenant(tenantId, signal),
    [tenantId],
  );
  const resource = useAsyncResource(load);
  if (resource.status === 'error' && !resource.data)
    return <WorkspaceError error={resource.error} onRetry={resource.reload} />;
  if (!resource.data) return <LoadingBlock rows={2} />;
  const quotas = resource.data.quotas.filter((quota) => codes.includes(quota.code));
  if (quotas.length === 0)
    return (
      <p className="text-body text-fg-secondary">
        Gói hiện tại không khai báo hạn mức cho tính năng này.
      </p>
    );
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {quotas.map((quota) => (
        <li key={quota.quotaId} className="flex items-start justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-fg">{quota.name}</p>
            <p className="text-caption text-fg-muted">{entitlementSourceLabel(quota.source)}</p>
          </div>
          <p className="shrink-0 text-sm font-semibold text-fg tabular-nums">
            {number(quota.limitValue)} {quota.unit}
          </p>
        </li>
      ))}
    </ul>
  );
}

function MemberUsage({ tenantId }: { tenantId: string }) {
  const load = useCallback(
    (signal: AbortSignal) => usageApi.activeMembers(tenantId, signal),
    [tenantId],
  );
  const resource = useAsyncResource(load);
  if (resource.status === 'error' && !resource.data)
    return <WorkspaceError error={resource.error} onRetry={resource.reload} />;
  if (!resource.data) return <LoadingBlock rows={1} />;
  const d = resource.data;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-semibold text-fg tabular-nums">
        {number(d.usageValue)} / {limitText(d.limitValue)} hội viên
      </p>
      <p className="text-caption text-fg-secondary">
        {number(d.active)} đang hoạt động + {number(d.reserved)} chờ thanh toán (được giữ chỗ trong
        hạn mức).
      </p>
    </div>
  );
}

function EventUsage({ tenantId }: { tenantId: string }) {
  const load = useCallback(
    (signal: AbortSignal) => usageApi.eventsThisMonth(tenantId, signal),
    [tenantId],
  );
  const resource = useAsyncResource(load);
  if (resource.status === 'error' && !resource.data)
    return <WorkspaceError error={resource.error} onRetry={resource.reload} />;
  if (!resource.data) return <LoadingBlock rows={1} />;
  const d = resource.data;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-semibold text-fg tabular-nums">
        {number(d.usageValue)} / {limitText(d.limitValue)} sự kiện tháng này
      </p>
      <p className="text-caption text-fg-secondary">
        Tính mọi sự kiện tạo từ {formatDateTime(d.periodStart)} đến trước{' '}
        {formatDateTime(d.periodEnd)}, kể cả nháp và đã hủy.
      </p>
    </div>
  );
}

const LIVE_USAGE: Record<LiveUsageQuota, (props: { tenantId: string }) => ReactElement> = {
  ACTIVE_MEMBERS: MemberUsage,
  EVENTS_PER_MONTH: EventUsage,
};

/** Body of a granted feature's "Xem chi tiết" sheet: the plan quotas tied to it and current usage. */
export function FeatureQuotaDetail({
  tenantId,
  feature,
}: {
  tenantId: string;
  feature: EffectiveFeature;
}) {
  const canReadQuotas = useTenantPermission('TENANT_QUOTA_READ');
  const { accessContext } = useAuth();
  // Live counters are read from the owning services, which serve the association admin.
  const admin = accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';
  const codes = quotaCodesOf(feature.code);
  const live = LIVE_USAGE_QUOTAS.filter((code) => codes.includes(code));

  if (codes.length === 0)
    return (
      <p className="text-body text-fg-secondary">
        Gói không đặt hạn mức riêng cho tính năng này; tính năng được dùng trong phạm vi gói.
      </p>
    );
  return (
    <div className="flex flex-col gap-6">
      <Section title="Hạn mức hiệu lực">
        {canReadQuotas ? (
          <Quotas tenantId={tenantId} codes={codes} />
        ) : (
          <p className="text-body text-fg-secondary">Tài khoản chưa được cấp quyền xem hạn mức.</p>
        )}
      </Section>
      <Section title="Mức sử dụng hiện tại">
        {!admin ? (
          <p className="text-body text-fg-secondary">
            Chỉ quản trị viên hiệp hội xem được mức sử dụng hiện tại.
          </p>
        ) : live.length === 0 ? (
          <p className="text-body text-fg-secondary">
            Hệ thống chưa đếm mức sử dụng cho các hạn mức của tính năng này.
          </p>
        ) : (
          live.map((code) => {
            const Usage = LIVE_USAGE[code];
            return <Usage key={code} tenantId={tenantId} />;
          })
        )}
      </Section>
    </div>
  );
}
