import { Link, useLocation } from 'react-router';
import { MutationAvailabilityProvider } from '@/core/permissions/MutationAvailability';
import { useAssociationAvailability } from '@/features/tenant/model/useAssociationAvailability';
import { useAuth } from '@/core/auth';
import { usePortalTenant } from '@/core/tenantSite';
import { Alert } from '@/shared/ui';
import { staffCanOpen } from '@/features/tenant/model/staffAccess';
import { tenantPaths, useTenantId } from '@/features/tenant';
import { TenantColorScope } from '@/features/tenant/components/TenantColorScope';
import { ApplicationShell, type AreaNavGroup } from '../ApplicationShell';

/** ASSOCIATION_ADMIN area navigation (presentation only; services authorize every request). */
const NAVIGATION: readonly AreaNavGroup[] = [
  {
    label: 'Tổng quan',
    icon: 'layout',
    items: [{ to: tenantPaths.home, label: 'Tổng quan', end: true }],
  },
  {
    label: 'Hiệp hội',
    icon: 'association',
    items: [
      { to: tenantPaths.profile, label: 'Hồ sơ & trang giới thiệu' },
      { to: tenantPaths.settings, label: 'Tính năng' },
      { to: '/association/access/staff', label: 'Nhân sự' },
      { to: '/association/access/roles', label: 'Vai trò nhân sự' },
      { to: tenantPaths.usage, label: 'Hạn mức' },
    ],
  },
  {
    label: 'Hội viên',
    icon: 'members',
    items: [{ to: '/association/memberships', label: 'Hội viên' }],
  },
  {
    label: 'Gói hội viên',
    icon: 'sparkles',
    items: [{ to: '/association/membership-packages', label: 'Gói hội viên' }],
  },
  {
    label: 'Cộng đồng',
    icon: 'events',
    items: [
      { to: '/association/community/content', label: 'Tin tức' },
      { to: '/association/community/surveys', label: 'Khảo sát' },
      { to: '/association/community/voting', label: 'Biểu quyết' },
      { to: '/association/community/events', label: 'Sự kiện' },
    ],
  },
  {
    label: 'Báo cáo',
    icon: 'compass',
    items: [
      { to: '/association/ai-documents', label: 'Tài liệu trợ lý AI' },
      { to: '/association/insights', label: 'Tổng quan báo cáo', end: true },
      { to: '/association/insights/engagement', label: 'Điểm hoạt động' },
      { to: '/association/insights/audit', label: 'Lịch sử hoạt động' },
    ],
  },
  {
    label: 'Gói & thanh toán',
    icon: 'payments',
    items: [
      { to: tenantPaths.subscription, label: 'Gói nền tảng' },
      { to: '/association/billing', label: 'Hóa đơn & thanh toán', end: true },
      { to: '/association/billing/receiving', label: 'Tài khoản nhận tiền' },
    ],
  },
  { label: 'Hỗ trợ', icon: 'help', items: [{ to: tenantPaths.support, label: 'Hỗ trợ' }] },
];

/**
 * ASSOCIATION_ADMIN application area (`/association/*`). Every section operates the tenant IAM
 * resolved for the session; services still check live permission and tenant state per request.
 */
export function AssociationLayout() {
  const { accessContext } = useAuth();
  const tenantId = useTenantId();
  const availability = useAssociationAvailability(tenantId);
  const location = useLocation();
  const suspended = availability.data?.status === 'SUSPENDED';
  const supportOrAccount =
    location.pathname.startsWith('/association/support') ||
    location.pathname === '/account' ||
    location.pathname.startsWith('/account/');
  const navigation =
    accessContext.status === 'resolved' && accessContext.role === 'CUSTOM'
      ? NAVIGATION.map((group) => ({
          ...group,
          items: group.items.filter((item) => staffCanOpen(item.to, accessContext.permissions)),
        })).filter((group) => group.items.length > 0)
      : NAVIGATION;
  // Opened through another association's portal: say so, never switch the signed-in scope.
  const portal = usePortalTenant();
  const notice =
    portal && tenantId && portal.tenantId.toLowerCase() !== tenantId.toLowerCase() ? (
      <Alert tone="warning">
        Bạn đang mở cổng của {portal.displayName}, nhưng tài khoản này quản trị một hiệp hội khác.
        Dữ liệu bên dưới là của hiệp hội của bạn.
      </Alert>
    ) : null;
  return (
    <MutationAvailabilityProvider blocked={suspended && !supportOrAccount}>
      <TenantColorScope tenantId={tenantId}>
        <ApplicationShell
          areaLabel="Hiệp hội"
          navigation={navigation}
          notice={
            <>
              {notice}
              {suspended ? (
                <Alert tone="warning">
                  Hiệp hội đang tạm đình chỉ
                  {availability.data?.reason ? `: ${availability.data.reason}` : ''}. Bạn vẫn xem
                  được thông tin, hóa đơn và{' '}
                  <Link className="underline" to="/association/support">
                    gửi hỗ trợ
                  </Link>
                  .
                </Alert>
              ) : null}
            </>
          }
        />
      </TenantColorScope>
    </MutationAvailabilityProvider>
  );
}
