import { platformPaths } from '@/features/platform';
import { ApplicationShell, type AreaNavGroup } from '../ApplicationShell';

/**
 * SUPER_ADMIN area navigation. Grouping is presentation only: every page is still authorized by its
 * backend service, and the governance pages re-confirm PLATFORM authority with IAM.
 */
const NAVIGATION: readonly AreaNavGroup[] = [
  { label: 'Tổng quan', items: [{ to: platformPaths.home, label: 'Tổng quan', end: true }] },
  {
    label: 'Hiệp hội',
    items: [
      { to: platformPaths.registrations, label: 'Hồ sơ đăng ký' },
      { to: platformPaths.tenants, label: 'Hiệp hội' },
      { to: platformPaths.support, label: 'Hỗ trợ' },
    ],
  },
  {
    label: 'Gói dịch vụ',
    items: [
      { to: platformPaths.plans, label: 'Gói' },
      { to: platformPaths.features, label: 'Tính năng' },
      { to: platformPaths.quotas, label: 'Hạn mức' },
    ],
  },
  {
    label: 'Doanh nghiệp',
    items: [{ to: '/admin/company-registrations', label: 'Hồ sơ doanh nghiệp' }],
  },
  {
    label: 'Tài khoản & quyền',
    items: [
      { to: '/admin/accounts', label: 'Tài khoản' },
      { to: '/admin/access/roles', label: 'Vai trò' },
      { to: '/admin/access/permissions', label: 'Danh mục quyền' },
      { to: '/admin/access/assignments', label: 'Gán quyền' },
      { to: '/admin/access/invitations', label: 'Mời nhân sự' },
    ],
  },
  {
    label: 'Thông báo',
    items: [
      { to: '/admin/notifications/email', label: 'Cấu hình email' },
      { to: '/admin/notifications/templates', label: 'Mẫu email' },
    ],
  },
  {
    label: 'Tài chính',
    items: [
      { to: '/admin/finance/reconciliation', label: 'Đối soát' },
      { to: '/admin/finance/delivery', label: 'Khôi phục sự kiện' },
    ],
  },
  {
    label: 'Báo cáo',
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
