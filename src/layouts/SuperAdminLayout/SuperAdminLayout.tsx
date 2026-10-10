import { platformPaths } from '@/features/platform';
import { ApplicationShell, type AreaNavGroup } from '../ApplicationShell';

/**
 * SUPER_ADMIN area navigation. Grouping is presentation only: every page is still authorized by its
 * backend service, and the governance pages re-confirm PLATFORM authority with IAM.
 */
const NAVIGATION: readonly AreaNavGroup[] = [
  {
    label: 'Tổng quan',
    icon: 'layout',
    items: [{ to: platformPaths.home, label: 'Tổng quan', end: true }],
  },
  {
    label: 'Hiệp hội',
    icon: 'association',
    items: [
      { to: platformPaths.registrations, label: 'Hồ sơ đăng ký' },
      { to: platformPaths.tenants, label: 'Hiệp hội' },
      { to: platformPaths.support, label: 'Hỗ trợ' },
    ],
  },
  {
    label: 'Gói dịch vụ',
    icon: 'platform',
    items: [{ to: platformPaths.plans, label: 'Gói' }],
  },
  {
    label: 'Doanh nghiệp',
    icon: 'business',
    items: [{ to: '/admin/company-registrations', label: 'Hồ sơ doanh nghiệp' }],
  },
  {
    label: 'Tài khoản & quyền',
    icon: 'shield',
    items: [
      { to: '/admin/accounts', label: 'Tài khoản' },
      { to: '/admin/access/roles', label: 'Vai trò' },
      { to: '/admin/access/permissions', label: 'Danh mục quyền' },
    ],
  },
  {
    label: 'Thông báo',
    icon: 'mail',
    items: [
      { to: '/admin/notifications/email', label: 'Cấu hình email' },
      { to: '/admin/notifications/templates', label: 'Mẫu email' },
    ],
  },
  {
    label: 'Tài chính',
    icon: 'payments',
    items: [
      { to: '/admin/finance/reconciliation', label: 'Đối soát' },
      { to: '/admin/finance/delivery', label: 'Khôi phục sự kiện' },
    ],
  },
  {
    label: 'Quản trị AI',
    icon: 'platform',
    items: [
      { to: '/admin/ai/providers', label: 'Provider' },
      { to: '/admin/ai/models', label: 'Model' },
      { to: '/admin/ai/tenants', label: 'Cấu hình và token hiệp hội' },
    ],
  },
  {
    label: 'Báo cáo',
    icon: 'compass',
    items: [
      { to: '/admin/insights', label: 'Báo cáo nền tảng', end: true },
      { to: '/admin/insights/audit', label: 'Nhật ký kiểm toán' },
    ],
  },
];

/** SUPER_ADMIN application area (`/admin/*`). */
export function SuperAdminLayout() {
  return <ApplicationShell areaLabel="Quản trị nền tảng" navigation={NAVIGATION} />;
}
