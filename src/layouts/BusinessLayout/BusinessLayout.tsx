import { ApplicationShell, type AreaNavGroup } from '../ApplicationShell';

/** BUSINESS_OWNER area navigation (presentation only; services authorize every request). */
const NAVIGATION: readonly AreaNavGroup[] = [
  {
    label: 'Tổng quan',
    icon: 'layout',
    items: [{ to: '/business', label: 'Tổng quan', end: true }],
  },
  {
    label: 'Doanh nghiệp',
    icon: 'business',
    items: [
      { to: '/business/company', label: 'Hồ sơ', end: true },
      { to: '/business/company/contacts', label: 'Liên hệ' },
      { to: '/business/company/representatives', label: 'Người đại diện' },
      { to: '/business/company/products-services', label: 'Sản phẩm / dịch vụ' },
      { to: '/business/company/capabilities', label: 'Năng lực' },
      { to: '/business/company/markets', label: 'Thị trường' },
      { to: '/business/company/industries', label: 'Ngành nghề' },
      { to: '/business/company/visibility-policies', label: 'Hiển thị' },
    ],
  },
  {
    label: 'Hội viên',
    icon: 'members',
    items: [
      { to: '/business/memberships', label: 'Hội viên' },
      { to: '/business/membership-applications', label: 'Hồ sơ gia nhập' },
      { to: '/business/membership-invitations', label: 'Lời mời' },
    ],
  },
  {
    label: 'Cộng đồng',
    icon: 'events',
    items: [
      { to: '/business/community', label: 'Tổng quan', end: true },
      { to: '/business/community/news', label: 'Tin tức' },
      { to: '/business/community/surveys', label: 'Khảo sát' },
      { to: '/business/community/voting', label: 'Biểu quyết' },
      { to: '/business/community/events', label: 'Sự kiện' },
    ],
  },
  {
    label: 'Giao thương',
    icon: 'network',
    items: [
      { to: '/business/networking', label: 'Tổng quan', end: true },
      { to: '/business/networking/companies', label: 'Danh bạ' },
      { to: '/business/networking/needs', label: 'Nhu cầu' },
      { to: '/business/networking/opportunities', label: 'Cơ hội' },
      { to: '/business/networking/connections', label: 'Kết nối' },
      { to: '/business/networking/meetings', label: 'Lịch hẹn' },
      { to: '/business/networking/cards', label: 'Danh thiếp' },
    ],
  },
  { label: 'Ưu đãi', icon: 'sparkles', items: [{ to: '/business/offers', label: 'Ưu đãi' }] },
  {
    label: 'Thanh toán',
    icon: 'payments',
    items: [{ to: '/business/payments', label: 'Thanh toán' }],
  },
];

/** BUSINESS_OWNER application area (`/business/*`). */
export function BusinessLayout() {
  return <ApplicationShell areaLabel="Doanh nghiệp" navigation={NAVIGATION} />;
}
