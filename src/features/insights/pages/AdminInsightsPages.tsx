import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { usePlatformAuthority } from '@/features/accessControl/hooks/authorityContext';
import { PageHeader, StatusPanel } from '@/shared/ui';
import { AuditView } from '../components/AuditView';
import { INSIGHTS_PERMISSIONS, type InsightsScope } from '../model/contracts';

const ADMIN_SCOPE: InsightsScope = { type: 'admin' };

function usePermissions() {
  const authority = usePlatformAuthority();
  const permissions = authority?.scopeType === 'PLATFORM' ? authority.permissions : [];
  return (code: string) => permissions.includes(code);
}

/** SUPER_ADMIN oversight includes platform and tenant evidence; tenant users remain scoped. */
export function AdminAuditPage() {
  const allows = usePermissions();
  return (
    <ManagementWorkspace
      category="Tra cứu hoạt động"
      icon="compass"
      header={
        <>
          <PageHeader
            title="Nhật ký hoạt động"
            description="Theo dõi người thực hiện, thời điểm và kết quả hoạt động."
            breadcrumbs={[{ label: 'Nhật ký hoạt động' }]}
          />
        </>
      }
    >
      {allows(INSIGHTS_PERMISSIONS.audit) ? (
        <AuditView scope={ADMIN_SCOPE} canExport={allows(INSIGHTS_PERMISSIONS.export)} />
      ) : (
        <StatusPanel
          icon="lock"
          eyebrow="403"
          title="Tài khoản chưa được cấp quyền xem nhật ký hoạt động."
          description="Liên hệ người quản lý để được cấp quyền xem nhật ký nền tảng."
        />
      )}
    </ManagementWorkspace>
  );
}
