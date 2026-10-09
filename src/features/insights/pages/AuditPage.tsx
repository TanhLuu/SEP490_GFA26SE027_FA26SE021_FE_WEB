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
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Nhật ký kiểm toán"
        description="Sự kiện bảo mật, nghiệp vụ và quản trị của hiệp hội. Nhật ký không chứa nội dung trao đổi riêng giữa doanh nghiệp."
        breadcrumbs={[
          { label: 'Báo cáo', to: insightsPaths.dashboard },
          { label: 'Nhật ký kiểm toán' },
        ]}
      />
      <AuditView scope={scope} canExport={allows(INSIGHTS_PERMISSIONS.export)} />
    </div>
  );
}
