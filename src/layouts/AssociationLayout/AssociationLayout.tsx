import { Moon, Sun } from 'lucide-react';
import { useAuth } from '@/core/auth';
import { staffCanOpen } from '@/features/tenant/model/staffAccess';
import { tenantPaths } from '@/features/tenant';
import { AssociationThemeProvider } from '@/features/tenant/components/AssociationThemeProvider';
import { useAssociationTheme } from '@/features/tenant/components/AssociationThemeContext';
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
      { to: tenantPaths.profile, label: 'Hồ sơ' },
      { to: tenantPaths.branding, label: 'Nhận diện' },
      { to: tenantPaths.settings, label: 'Cấu hình' },
      { to: '/association/access/roles', label: 'Vai trò nhân sự' },
      { to: '/association/access/permissions', label: 'Danh mục quyền' },
      { to: '/association/access/invitations', label: 'Mời nhân sự' },
      { to: '/association/access/assignments', label: 'Gán quyền nhân sự' },
      { to: tenantPaths.usage, label: 'Hạn mức' },
      { to: tenantPaths.export, label: 'Xuất dữ liệu' },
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
    items: [
      { to: '/association/membership-tiers', label: 'Hạng & quyền lợi' },
      { to: '/association/membership-requirements', label: 'Yêu cầu hồ sơ' },
      { to: '/association/membership-tags', label: 'Nhãn hội viên' },
      { to: '/association/unit-types', label: 'Loại đơn vị' },
      { to: '/association/units', label: 'Đơn vị' },
    ],
  },
  {
    label: 'Cộng đồng',
    icon: 'events',
    items: [
      { to: '/association/community', label: 'Tổng quan', end: true },
      { to: '/association/community/content', label: 'Tin tức' },
      { to: '/association/community/surveys', label: 'Khảo sát' },
      { to: '/association/community/voting', label: 'Biểu quyết' },
      { to: '/association/community/events', label: 'Sự kiện' },
    ],
  },
  {
    label: 'Xúc tiến thương mại',
    icon: 'network',
    items: [
      { to: '/association/trade/opportunities', label: 'Cơ hội giao thương' },
      { to: '/association/trade/introductions', label: 'Giới thiệu doanh nghiệp' },
    ],
  },
  {
    label: 'Báo cáo',
    icon: 'compass',
    items: [
      { to: '/association/insights', label: 'Tổng quan', end: true },
      { to: '/association/insights/engagement', label: 'Mức độ gắn kết' },
      { to: '/association/insights/audit', label: 'Nhật ký kiểm toán' },
    ],
  },
  {
    label: 'Gói & thanh toán',
    icon: 'payments',
    items: [
      { to: tenantPaths.subscription, label: 'Gói nền tảng' },
      { to: '/association/billing', label: 'Hóa đơn hội phí', end: true },
      { to: '/association/billing/fee-rules', label: 'Biểu phí' },
      { to: '/association/billing/receiving', label: 'Tài khoản nhận tiền' },
    ],
  },
  { label: 'Hỗ trợ', icon: 'help', items: [{ to: tenantPaths.support, label: 'Hỗ trợ' }] },
];

/** Theme toggle button rendered in the header bar — reads context set by AssociationThemeProvider. */
function AssociationThemeToggle() {
  const { theme, toggleTheme } = useAssociationTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Chuyển sang giao diện ${theme === 'dark' ? 'sáng' : 'tối'}`}
      aria-pressed={theme === 'dark'}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-fg-secondary transition-colors hover:bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {theme === 'dark' ? (
        <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

/**
 * ASSOCIATION_ADMIN application area (`/association/*`). Every section operates the tenant IAM
 * resolved for the session; services still check live permission and tenant state per request.
 */
export function AssociationLayout() {
  const { accessContext } = useAuth();
  const navigation =
    accessContext.status === 'resolved' && accessContext.role === 'CUSTOM'
      ? NAVIGATION.map((group) => ({
          ...group,
          items: group.items.filter((item) => staffCanOpen(item.to, accessContext.permissions)),
        })).filter((group) => group.items.length > 0)
      : NAVIGATION;
  return (
    <AssociationThemeProvider>
      <ApplicationShell
        areaLabel="Hiệp hội"
        navigation={navigation}
        headerActions={<AssociationThemeToggle />}
      />
    </AssociationThemeProvider>
  );
}
