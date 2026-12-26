import { useCallback, type ReactNode } from 'react';
import { useAuth } from '@/core/auth';
import { AppError } from '@/core/errors';
import { entitlementSourceLabel, platformApi } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { LoadingBlock } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { usageApi } from '../api/usageApi';
import type { QuotaCode, UsageCode } from '../model/featureQuotas';
import { useTenantPermission } from '../model/useTenantPermission';
import { WorkspaceError } from './WorkspaceStates';

const number = (value: number) => value.toLocaleString('vi-VN');
const limitText = (value: number | null) =>
  value === null ? 'Chưa cấu hình giới hạn' : number(value);
const period = (value: { periodStart: string; periodEnd: string }) =>
  `từ ${formatDateTime(value.periodStart)} đến trước ${formatDateTime(value.periodEnd)}`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h3 className="text-[12.5px] font-semibold text-fg-secondary">{title}</h3>
      {children}
    </section>
  );
}

function PlanQuota({ tenantId, code }: { tenantId: string; code: QuotaCode }) {
  const load = useCallback(
    (signal: AbortSignal) => platformApi.quotasForTenant(tenantId, signal),
    [tenantId],
  );
  const resource = useAsyncResource(load);
  if (resource.status === 'error' && !resource.data)
    return <WorkspaceError error={resource.error} onRetry={resource.reload} />;
  if (!resource.data) return <LoadingBlock rows={2} />;
  const quota = resource.data.quotas.find((item) => item.code === code);
  if (!quota)
    return (
      <p className="text-body text-fg-secondary">
        Gói hiện tại không khai báo hạn mức cho tính năng này.
      </p>
    );
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-fg">{quota.name}</p>
        <p className="text-caption text-fg-muted">{entitlementSourceLabel(quota.source)}</p>
      </div>
      <p className="shrink-0 text-sm font-semibold text-fg tabular-nums">
        {number(quota.limitValue)} {quota.unit}
      </p>
    </div>
  );
}

interface UsageView {
  figure: string;
  note: string;
}
/** The platform answered, but the service that counts this figure could not be read. */
const unavailable = () => new AppError({ category: 'server', status: 503 });

/** How each feature is counted: the figure and what it includes. */
const USAGE: Record<UsageCode, (tenantId: string, signal: AbortSignal) => Promise<UsageView>> = {
  ACTIVE_MEMBERS: async (tenantId, signal) => {
    const usage = await usageApi.activeMembers(tenantId, signal);
    return {
      figure: `${number(usage.usageValue)} / ${limitText(usage.limitValue)} hội viên`,
      note: `${number(usage.active)} đang hoạt động + ${number(usage.reserved)} chờ thanh toán (được giữ chỗ trong hạn mức).`,
    };
  },
  EVENTS_PER_MONTH: async (tenantId, signal) => {
    const usage = await usageApi.eventsThisMonth(tenantId, signal);
    return {
      figure: `${number(usage.usageValue)} / ${limitText(usage.limitValue)} sự kiện tháng này`,
      note: `Tính mọi sự kiện tạo ${period(usage)}, kể cả nháp và đã hủy.`,
    };
  },
  AI_ACCESS: async (tenantId, signal) => {
    const usage = await usageApi.aiThisMonth(tenantId, signal);
    if (usage.questionsUsed === null) throw unavailable();
    return {
      figure: `${number(usage.questionsUsed)} lượt hỏi tháng này`,
      note: `Cộng của tất cả hội viên ${period(usage)}.`,
    };
  },
  AI_ANALYSES_PER_MONTH: async (tenantId, signal) => {
    const usage = await usageApi.aiThisMonth(tenantId, signal);
    if (usage.analysesUsed === null) throw unavailable();
    return {
      figure: `${number(usage.analysesUsed)} / ${limitText(usage.analysesLimit)} lượt tháng này`,
      note: `Chỉ tính các lượt AI giải thích thành công ${period(usage)}.`,
    };
  },
};

function CurrentUsage({ tenantId, code }: { tenantId: string; code: UsageCode }) {
  const load = useCallback(
    (signal: AbortSignal) => USAGE[code](tenantId, signal),
    [tenantId, code],
  );
  const resource = useAsyncResource(load);
  if (resource.status === 'error' && !resource.data)
    return <WorkspaceError error={resource.error} onRetry={resource.reload} />;
  if (!resource.data) return <LoadingBlock rows={1} />;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-semibold text-fg tabular-nums">{resource.data.figure}</p>
      <p className="text-caption text-fg-secondary">{resource.data.note}</p>
    </div>
  );
}

/** Body of a granted feature's "Xem chi tiết" sheet: what limits it and current usage. */
export function FeatureQuotaDetail({ tenantId, code }: { tenantId: string; code: UsageCode }) {
  const canReadQuotas = useTenantPermission('TENANT_QUOTA_READ');
  const { accessContext } = useAuth();
  // Live counters are read from the owning services, which serve the association admin.
  const admin = accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';
  return (
    <div className="flex flex-col gap-6">
      <Section title="Hạn mức hiệu lực">
        {code === 'AI_ACCESS' ? (
          <p className="text-body text-fg-secondary">
            Số câu hỏi của mỗi hội viên do hiệp hội đặt trong từng gói hội viên.
          </p>
        ) : canReadQuotas ? (
          <PlanQuota tenantId={tenantId} code={code} />
        ) : (
          <p className="text-body text-fg-secondary">Tài khoản chưa được cấp quyền xem hạn mức.</p>
        )}
      </Section>
      <Section title="Mức sử dụng hiện tại">
        {admin ? (
          <CurrentUsage tenantId={tenantId} code={code} />
        ) : (
          <p className="text-body text-fg-secondary">
            Chỉ quản trị viên hiệp hội xem được mức sử dụng hiện tại.
          </p>
        )}
      </Section>
    </div>
  );
}
