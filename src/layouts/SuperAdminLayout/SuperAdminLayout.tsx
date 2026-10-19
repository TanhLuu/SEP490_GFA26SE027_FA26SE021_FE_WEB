import { platformPaths } from '@/features/platform';
import { SuperAdminShell, type AreaNavGroup } from './SuperAdminShell';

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
      { to: platformPaths.tenants, label: 'Hiệp hội' },
      { to: platformPaths.support, label: 'Hỗ trợ' },
    ],
  },
  {
    label: 'Gói dịch vụ',
    icon: 'platform',
    items: [
      { to: platformPaths.plans, label: 'Gói' },
      { to: '/admin/membership-benefits', label: 'Quyền lợi gói hội viên' },
    ],
  },
  {
    label: 'Doanh nghiệp',
    icon: 'business',
    items: [{ to: '/admin/companies', label: 'Doanh nghiệp' }],
  },
  {
    label: 'Danh mục hệ thống',
    icon: 'platform',
    items: [
      { to: '/admin/industries', label: 'Ngành nghề' },
      { to: '/admin/registration-document-types', label: 'Loại giấy tờ doanh nghiệp' },
      { to: '/admin/measurement-units', label: 'Đơn vị tính' },
      { to: '/admin/b2b-post-settings', label: 'Thời hạn bài B2B' },
    ],
  },
  {
    label: 'Tài khoản & quyền',
    icon: 'shield',
    items: [
      { to: '/admin/accounts', label: 'Tài khoản' },
      { to: '/admin/access/roles', label: 'Vai trò' },
    ],
  },
  {
    label: 'Thông báo',
    icon: 'mail',
    items: [
      { to: '/admin/notifications/firebase', label: 'Cấu hình Firebase' },
      { to: '/admin/notifications/email', label: 'Cấu hình email' },
      { to: '/admin/notifications/templates', label: 'Mẫu email' },
    ],
  },
  {
    label: 'Tài chính',
    icon: 'payments',
    items: [
      { to: '/admin/finance/invoices', label: 'Hóa đơn & thanh toán' },
      { to: '/admin/finance/payment-channels', label: 'Kênh thanh toán' },
    ],
  },
  {
    label: 'Quản trị AI',
    icon: 'platform',
    items: [
      { to: '/admin/ai/providers', label: 'Nhà cung cấp và mô hình' },
      { to: '/admin/ai/statistics', label: 'Thống kê sử dụng AI' },
    ],
  },
  {
    label: 'Thống kê & nhật ký',
    icon: 'compass',
    items: [
      { to: '/admin/insights', label: 'Thống kê nền tảng', end: true },
      { to: '/admin/insights/audit', label: 'Nhật ký hoạt động' },
    ],
  },
];

/** SUPER_ADMIN application area (`/admin/*`). */
export function SuperAdminLayout() {
  return <SuperAdminShell areaLabel="Quản trị nền tảng" navigation={NAVIGATION} />;
}
