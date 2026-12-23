import { useMemo } from 'react';
import { platformNavCounts, platformPaths } from '@/features/platformAdmin';
import { useNavCounts, withNavCounts } from '../navCounts';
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
    items: [
      { to: platformPaths.tenants, label: 'Danh sách hiệp hội' },
      { to: platformPaths.legalVerifications, label: 'Hồ sơ pháp lý' },
      { to: platformPaths.changeRequests, label: 'Thay đổi thông tin' },
      { to: platformPaths.payoutRequests, label: 'Duyệt tài khoản nhận tiền' },
    ],
  },
  {
    label: 'Doanh nghiệp',
    icon: 'business',
    category: 'Vận hành',
    items: [
      { to: '/admin/companies', label: 'Danh sách doanh nghiệp' },
      {
        to: '/admin/companies?tab=registrations',
        label: 'Hồ sơ đăng ký chờ duyệt',
        activePaths: ['/admin/companies/registrations'],
      },
      { to: '/admin/companies?tab=verification', label: 'Hồ sơ xác minh' },
    ],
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
    items: [{ to: platformPaths.plans, label: 'Gói nền tảng' }],
  },
  {
    label: 'Tài chính',
    icon: 'payments',
    category: 'Gói & tài chính',
    items: [
      { to: '/admin/finance/invoices', label: 'Hóa đơn gói nền tảng' },
      { to: '/admin/finance/invoices?tab=associations', label: 'Tổng thu hiệp hội' },
      {
        to: '/admin/finance/invoices?tab=payout-account',
        label: 'Tài khoản nhận tiền của BizConnect',
      },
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
      { to: '/admin/registration-document-types', label: 'Loại giấy tờ' },
      { to: '/admin/measurement-units', label: 'Đơn vị tính' },
      { to: '/admin/product-categories', label: 'Danh mục sản phẩm' },
    ],
  },
  {
    label: 'Thông báo',
    icon: 'mail',
    category: 'Quản trị & thiết lập',
    items: [
      { to: '/admin/notifications/email', label: 'Cấu hình email' },
      { to: '/admin/notifications/templates', label: 'Mẫu email' },
    ],
  },
  {
    label: 'Quản trị AI',
    icon: 'ai',
    category: 'Quản trị & thiết lập',
    items: [
      { to: '/admin/ai/providers', label: 'Cấu hình AI' },
      { to: '/admin/ai/statistics', label: 'Thống kê sử dụng' },
      { to: '/admin/ai/engagement-models', label: 'Phân loại hội viên' },
    ],
  },
  {
    label: 'Nhật ký hoạt động',
    icon: 'compass',
    category: 'Giám sát',
    items: [{ to: '/admin/insights/audit', label: 'Nhật ký hoạt động' }],
  },
];

export function SuperAdminLayout() {
  const counts = useNavCounts(platformNavCounts, 'platform');
  const navigation = useMemo(() => withNavCounts(NAVIGATION, counts), [counts]);
  return <SuperAdminShell areaLabel="Quản trị nền tảng" navigation={navigation} />;
}
