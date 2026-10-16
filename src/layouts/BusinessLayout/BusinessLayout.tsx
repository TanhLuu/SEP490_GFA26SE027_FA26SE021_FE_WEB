import { useCompanyStanding } from '@/features/company/model/useCompanyStanding';
import { Link } from 'react-router';
import { Alert } from '@/shared/ui';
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
    items: [{ to: '/business/company', label: 'Doanh nghiệp' }],
  },
  {
    label: 'Hội viên',
    icon: 'members',
    items: [{ to: '/business/memberships', label: 'Hội viên' }],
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
      { to: '/business/ai-assistant', label: 'Trợ lý AI' },
      { to: '/business/networking', label: 'Tổng quan', end: true },
      { to: '/business/networking/companies', label: 'Danh bạ' },
      { to: '/business/networking/needs', label: 'Bài đăng B2B' },
      { to: '/business/networking/connections', label: 'Kết nối' },
      { to: '/business/networking/meetings', label: 'Lịch hẹn' },
      { to: '/business/networking/cards', label: 'Danh thiếp' },
    ],
  },
  {
    label: 'Thanh toán',
    icon: 'payments',
    items: [{ to: '/business/payments', label: 'Thanh toán' }],
  },
  { label: 'Hỗ trợ', icon: 'help', items: [{ to: '/business/support', label: 'Hỗ trợ' }] },
];

/** BUSINESS_OWNER application area (`/business/*`). */
export function BusinessLayout() {
  const standing = useCompanyStanding();
  const notice = standing.suspended ? (
    <Alert tone="danger">
      Doanh nghiệp đang bị quản trị nền tảng đình chỉ
      {standing.reason ? ` với lý do: ${standing.reason}` : ''}. Bạn vẫn xem được hồ sơ, hội viên và
      hóa đơn, nhưng chưa thể đăng bài, kết nối, tham gia sự kiện, dùng trợ lý AI, mua hoặc gia hạn
      gói.{' '}
      <Link className="font-semibold underline" to="/business/support">
        Gửi yêu cầu hỗ trợ tới quản trị nền tảng
      </Link>
      .
    </Alert>
  ) : null;
  return <ApplicationShell areaLabel="Doanh nghiệp" navigation={NAVIGATION} notice={notice} />;
}
