import { useMemo } from 'react';
import { useCommunityAuthority } from '@/features/community';
import { PageHeader } from '@/shared/ui';
import { AuditView } from '../components/AuditView';
import { INSIGHTS_PERMISSIONS, type InsightsScope } from '../model/contracts';

/** `/association/insights/audit`: tenant audit evidence (INSIGHTS_AUDIT_READ, route-gated). */
export function AuditPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const scope = useMemo<InsightsScope>(() => ({ type: 'tenant', tenantId }), [tenantId]);
  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Nhật ký hoạt động"
        description="Xem ai đã thực hiện thao tác gì, vào lúc nào và kết quả trong hiệp hội."
        breadcrumbs={[{ label: 'Giám sát' }, { label: 'Nhật ký hoạt động' }]}
      />
      <AuditView scope={scope} canExport={allows(INSIGHTS_PERMISSIONS.export)} />
    </div>
  );
}
