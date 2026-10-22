import { platformPaths } from '@/features/platform';
import { SuperAdminShell, type AreaNavGroup } from './SuperAdminShell';

/** Presentation groups only. Route and backend authorization are unchanged. */
const NAVIGATION: readonly AreaNavGroup[] = [
  {
    label: 'Tổng quan',
    icon: 'layout',
    items: [{ to: platformPaths.home, label: 'Tổng quan', end: true }],
  },
  {
    label: 'Hiệp hội',
    icon: 'association',
    category: 'Vận hành',
    items: [{ to: platformPaths.tenants, label: 'Danh sách hiệp hội' }],
  },
  {
    label: 'Doanh nghiệp',
    icon: 'business',
    category: 'Vận hành',
    items: [{ to: '/admin/companies', label: 'Doanh nghiệp' }],
  },
  {
    label: 'Yêu cầu hỗ trợ',
    icon: 'help',
    category: 'Vận hành',
    items: [{ to: platformPaths.support, label: 'Yêu cầu hỗ trợ' }],
  },
  {
    label: 'Gói dịch vụ',
    icon: 'sparkles',
    category: 'Gói & tài chính',
    items: [
      { to: platformPaths.plans, label: 'Gói nền tảng' },
      { to: '/admin/membership-benefits', label: 'Quyền lợi gói hội viên' },
    ],
  },
  {
    label: 'Tài chính',
    icon: 'payments',
    category: 'Gói & tài chính',
    items: [
      { to: '/admin/finance/invoices', label: 'Hóa đơn & thanh toán' },
      { to: '/admin/finance/payment-channels', label: 'Kênh thanh toán' },
      { to: '/admin/finance/transactions', label: 'Nhật ký giao dịch' },
    ],
  },
  {
    label: 'Tài khoản & quyền',
    icon: 'shield',
    category: 'Quản trị & thiết lập',
    items: [
      { to: '/admin/accounts', label: 'Tài khoản' },
      { to: '/admin/access/roles', label: 'Vai trò' },
    ],
  },
  {
    label: 'Danh mục hệ thống',
    icon: 'platform',
    category: 'Quản trị & thiết lập',
    items: [
      { to: '/admin/industries', label: 'Ngành nghề' },
      { to: '/admin/registration-document-types', label: 'Loại giấy tờ doanh nghiệp' },
      { to: '/admin/measurement-units', label: 'Đơn vị tính' },
      { to: '/admin/b2b-post-settings', label: 'Thời hạn bài B2B' },
    ],
  },
  {
    label: 'Thông báo',
    icon: 'mail',
    category: 'Quản trị & thiết lập',
    items: [
      { to: '/admin/notifications/email', label: 'Cấu hình email' },
      { to: '/admin/notifications/templates', label: 'Mẫu email' },
      { to: '/admin/notifications/firebase', label: 'Cấu hình Firebase' },
    ],
  },
  {
    label: 'Quản trị AI',
    icon: 'ai',
    category: 'Quản trị & thiết lập',
    items: [
      { to: '/admin/ai/providers', label: 'Nhà cung cấp và mô hình' },
      { to: '/admin/ai/statistics', label: 'Thống kê sử dụng AI' },
    ],
  },
  {
    label: 'Báo cáo & nhật ký',
    icon: 'compass',
    category: 'Giám sát',
    items: [
      { to: '/admin/insights', label: 'Thống kê nền tảng', end: true },
      { to: '/admin/insights/audit', label: 'Nhật ký hoạt động' },
      { to: '/admin/system-health', label: 'Sức khỏe hệ thống' },
    ],
  },
];

export function SuperAdminLayout() {
  return <SuperAdminShell areaLabel="Quản trị nền tảng" navigation={NAVIGATION} />;
}
