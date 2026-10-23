import { useTenantPermission } from '../model/useTenantPermission';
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
import { Alert, Button, DataTable, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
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
    (signal: AbortSignal) => platformApi.usage(tenantId, {}, signal),
    [tenantId],
  );
  const usage = useAsyncResource(loader);
  if (usage.status === 'error')
    return <WorkspaceError error={usage.error} onRetry={usage.reload} />;
  if (!usage.data) return <LoadingBlock rows={2} />;
  return (
    <div className="space-y-4">
      <p className="text-caption text-fg-secondary">
        Số liệu hiện tại từ dịch vụ quản lý hội viên và AI. Lượt AI tính theo tháng dương lịch, giờ
        Việt Nam.
      </p>
      <DataTable<TenantUsage>
        caption="Mức sử dụng hiện tại"
        rows={usage.data}
        rowKey={(row) => row.quota.quotaId}
        columns={[
          { header: 'Hạn mức', cell: (row) => row.quota.name },
          {
            header: 'Đã dùng / tổng',
            cell: (row) =>
              `${number(row.usageValue)} / ${row.effectiveLimit === null ? 'Chưa cấu hình' : number(row.effectiveLimit)} ${row.quota.unit}`,
          },
          {
            header: 'Còn lại',
            cell: (row) =>
              row.effectiveLimit === null
                ? 'Chưa cấu hình'
                : number(Math.max(0, row.effectiveLimit - row.usageValue)),
          },
          { header: 'Cập nhật', cell: (row) => formatDateTime(row.capturedAt) },
        ]}
      />
      <Button variant="outline" onClick={usage.reload}>
        Tải số liệu mới
      </Button>
    </div>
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
        Sự kiện tháng theo giờ Việt Nam: {number(d.usageValue)} /{' '}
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
  const canReadQuotas = useTenantPermission('TENANT_QUOTA_READ');
  const canReadUsage = useTenantPermission('TENANT_USAGE_READ');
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
            {canReadQuotas ? (
              <Panel title="Hạn mức hiệu lực">
                <Quotas tenantId={tenantId} />
              </Panel>
            ) : null}
            {canReadUsage ? (
              <Panel title="Mức sử dụng đã ghi nhận">
                <Usage tenantId={tenantId} />
              </Panel>
            ) : null}
          </>
        )}
      </WithTenant>
    </div>
  );
}
