import type { TenantDetail } from '@/features/platform';
import { formatDateTime } from '@/shared/utils/formatDateTime';

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
      <p className="text-xs text-fg-muted font-medium">{label}</p>
      <p className="mt-1 text-sm font-semibold text-fg truncate">{value}</p>
    </div>
  );
}

/** Contact and lifecycle dates shown above the association detail tabs. */
export function TenantDetailSummary({ tenant }: { tenant: TenantDetail }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Fact label="Email liên hệ" value={tenant.profile?.contactEmail || 'Chưa cập nhật'} />
      <Fact
        label="Khởi tạo lúc"
        value={tenant.provisionedAt ? formatDateTime(tenant.provisionedAt) : 'Chưa khởi tạo'}
      />
      <Fact
        label="Kích hoạt lúc"
        value={tenant.activatedAt ? formatDateTime(tenant.activatedAt) : 'Chưa kích hoạt'}
      />
      <Fact
        label="Trạng thái đóng"
        value={tenant.closedAt ? formatDateTime(tenant.closedAt) : 'Chưa đóng'}
      />
    </div>
  );
}
