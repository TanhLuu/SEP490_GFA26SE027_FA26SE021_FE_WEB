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
    items: [
      { to: '/association/membership-applications', label: 'Hồ sơ gia nhập' },
      { to: '/association/memberships', label: 'Hội viên' },
      { to: '/association/membership-invitations', label: 'Lời mời' },
      { to: '/association/membership-changes', label: 'Yêu cầu thay đổi' },
      { to: '/association/member-offers', label: 'Ưu đãi hội viên' },
    ],
  },
  {
    label: 'Tổ chức',
    icon: 'platform',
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
      { to: '/association/insights', label: 'Tổng quan', end: true },
      { to: '/association/insights/engagement', label: 'Điểm hoạt động' },
      { to: '/association/insights/audit', label: 'Nhật ký kiểm toán' },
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
    <TenantColorScope tenantId={tenantId}>
      <ApplicationShell areaLabel="Hiệp hội" navigation={navigation} notice={notice} />
    </TenantColorScope>
  );
}
