import { useCompanyStanding } from '@/features/company/model/useCompanyStanding';
import { Link } from 'react-router';
import { Alert } from '@/shared/ui';
import { BusinessShell } from '../BusinessShell';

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
  return <BusinessShell notice={notice} />;
}
