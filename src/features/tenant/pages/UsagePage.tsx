import { useCallback } from 'react';
import { useAuth } from '@/core/auth';
import { membershipQuotaApi } from '@/features/membership/api/quotaApi';
import { eventApi } from '@/features/event/api/eventApi';
import {
  entitlementSourceLabel,
  platformApi,
  type EffectiveQuota,
  type TenantUsage,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, DataTable, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate } from '@/shared/utils/formatMoney';
import { WithTenant, WorkspaceError } from '../components/WorkspaceStates';

const number = (value: number) => value.toLocaleString('vi-VN');

function Quotas({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.quotasForTenant(tenantId, signal),
    [tenantId],
  );
  const quotas = useAsyncResource(loader);
  if (quotas.status === 'error' && !quotas.data)
    return <WorkspaceError error={quotas.error} onRetry={quotas.reload} />;
  if (!quotas.data) return <LoadingBlock rows={2} />;
  if (quotas.data.quotas.length === 0) {
    return <p className="text-body text-fg-secondary">Gói hiện tại không khai báo hạn mức.</p>;
  }
  return (
    <DataTable<EffectiveQuota>
      caption="Hạn mức hiệu lực"
      rows={quotas.data.quotas}
      rowKey={(row) => row.quotaId}
      columns={[
        { header: 'Hạn mức', cell: (row) => <span className="font-medium">{row.name}</span> },
        {
          header: 'Giới hạn',
          align: 'right',
          cell: (row) => `${number(row.limitValue)} ${row.unit}`,
        },
        { header: 'Nguồn', hideOnMobile: true, cell: (row) => entitlementSourceLabel(row.source) },
      ]}
    />
  );
}

function Usage({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.usage(tenantId, signal),
    [tenantId],
  );
  const usage = useAsyncResource(loader);
  if (usage.status === 'error' && !usage.data)
    return <WorkspaceError error={usage.error} onRetry={usage.reload} />;
  if (!usage.data) return <LoadingBlock rows={2} />;
  if (usage.data.length === 0) {
    return (
      <p className="text-body text-fg-secondary">
        Chưa có số liệu sử dụng nào được ghi nhận cho hiệp hội.
      </p>
    );
  }
  return (
    <DataTable<TenantUsage>
      caption="Số liệu sử dụng"
      rows={usage.data}
      rowKey={(row) => row.usageSnapshotId}
      columns={[
        { header: 'Hạn mức', cell: (row) => <span className="font-medium">{row.quota.name}</span> },
        {
          header: 'Đã dùng',
          align: 'right',
          cell: (row) =>
            `${number(row.usageValue)}${row.effectiveLimit !== null ? ` / ${number(row.effectiveLimit)}` : ''} ${row.quota.unit}`,
        },
        {
          header: 'Tỷ lệ',
          align: 'right',
          cell: (row) =>
            row.percentageUsed !== null ? `${row.percentageUsed.toLocaleString('vi-VN')}%` : '—',
        },
        {
          header: 'Kỳ đo',
          hideOnMobile: true,
          cell: (row) => `${formatDate(row.periodStart)} – ${formatDate(row.periodEnd)}`,
        },
        {
          header: 'Ghi nhận lúc',
          hideOnMobile: true,
          cell: (row) => formatDateTime(row.capturedAt),
        },
      ]}
    />
  );
}

function CurrentMembershipUsage({ tenantId }: { tenantId: string }) {
  const load = useCallback(
    (signal: AbortSignal) => membershipQuotaApi.usage(tenantId, signal),
    [tenantId],
  );
  const resource = useAsyncResource(load);
  if (resource.status === 'error')
    return <WorkspaceError error={resource.error} onRetry={resource.reload} />;
  if (!resource.data) return <LoadingBlock rows={1} />;
  const d = resource.data;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body">
        Hội viên: {number(d.active)} ACTIVE + {number(d.reserved)} chờ thanh toán ={' '}
        {number(d.usageValue)} /{' '}
        {d.limitValue === null ? 'Chưa cấu hình giới hạn' : number(d.limitValue)}
      </p>
      <p className="text-caption text-fg-secondary">
        Hồ sơ PENDING_FEE giữ chỗ trước khi phát hành hóa đơn.
      </p>
    </div>
  );
}
function CurrentEventUsage({ tenantId }: { tenantId: string }) {
  const load = useCallback(
    (signal: AbortSignal) => eventApi.quotaUsage(tenantId, signal),
    [tenantId],
  );
  const resource = useAsyncResource(load);
  if (resource.status === 'error')
    return <WorkspaceError error={resource.error} onRetry={resource.reload} />;
  if (!resource.data) return <LoadingBlock rows={1} />;
  const d = resource.data;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body">
        Sự kiện tháng UTC: {number(d.usageValue)} /{' '}
        {d.limitValue === null ? 'Chưa cấu hình giới hạn' : number(d.limitValue)}
      </p>
      <p className="text-caption text-fg-secondary">
        Tính mọi sự kiện tạo từ {formatDateTime(d.periodStart)} đến trước{' '}
        {formatDateTime(d.periodEnd)}, kể cả nháp và đã hủy.
      </p>
    </div>
  );
}

/** `/association/usage`: effective quotas and the usage snapshots recorded by the platform. */
export function UsagePage() {
  const { accessContext } = useAuth();
  const admin = accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Hạn mức & mức sử dụng"
        description="Giới hạn theo gói hiện tại và số liệu sử dụng đã được ghi nhận."
      />
      <Alert tone="info">
        Mức sử dụng hiện tại được đếm từ Company và Community. Bảng lịch sử bên dưới là các snapshot
        đã ghi nhận.
      </Alert>
      <WithTenant>
        {(tenantId) => (
          <>
            {admin ? (
              <Panel title="Mức sử dụng hiện tại">
                <div className="flex flex-col gap-4">
                  <CurrentMembershipUsage tenantId={tenantId} />
                  <CurrentEventUsage tenantId={tenantId} />
                </div>
              </Panel>
            ) : null}
            <Panel title="Hạn mức hiệu lực">
              <Quotas tenantId={tenantId} />
            </Panel>
            <Panel title="Mức sử dụng đã ghi nhận">
              <Usage tenantId={tenantId} />
            </Panel>
          </>
        )}
      </WithTenant>
    </div>
  );
}
