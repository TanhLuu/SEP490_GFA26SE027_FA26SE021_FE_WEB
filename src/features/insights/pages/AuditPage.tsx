import { useMemo } from 'react';
import { useCommunityAuthority } from '@/features/community/model/scopeContext';
import { PageHeader } from '@/shared/ui';
import { AuditView } from '../components/AuditView';
import { INSIGHTS_PERMISSIONS, type InsightsScope } from '../model/contracts';
import { insightsPaths } from '../insightsPaths';

/** `/association/insights/audit`: tenant audit evidence (INSIGHTS_AUDIT_READ, route-gated). */
export function AuditPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const scope = useMemo<InsightsScope>(() => ({ type: 'tenant', tenantId }), [tenantId]);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Lịch sử hoạt động"
        description="Xem ai đã thực hiện thao tác gì, vào lúc nào và kết quả trong hiệp hội."
        breadcrumbs={[
          { label: 'Báo cáo', to: insightsPaths.dashboard },
          { label: 'Lịch sử hoạt động' },
        ]}
      />
      <AuditView scope={scope} canExport={allows(INSIGHTS_PERMISSIONS.export)} />
    </div>
  );
}
