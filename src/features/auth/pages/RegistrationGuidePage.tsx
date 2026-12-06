import { Download } from 'lucide-react';
import { Link } from 'react-router';
import { MOBILE_APP_DOWNLOAD_URL } from '@/shared/constants/mobileApp';
import { buttonClassName } from '@/shared/ui';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';

/** Explains the existing mobile registration flow; this page never creates an account. */
export function RegistrationGuidePage() {
  return (
    <AuthCard
      title="Đăng ký doanh nghiệp"
      description="Bắt đầu trên ứng dụng BizConnect dành cho Android."
      footer={
        <p>
          Tài khoản quản trị hoặc nhân sự? <Link to={authPaths.login}>Đăng nhập trên Web</Link>
        </p>
      }
    >
      <ol className="registration-steps">
        {[
          ['1', 'Tạo tài khoản và xác thực email', 'Mở ứng dụng, chọn Đăng ký và xác thực email.'],
          ['2', 'Gửi hồ sơ doanh nghiệp', 'Bổ sung thông tin, giấy tờ và theo dõi kết quả duyệt.'],
          [
            '3',
            'Tìm hiệp hội để tham gia',
            'Sau khi hồ sơ được duyệt, chọn hiệp hội và gửi đơn; đăng ký gói, thanh toán khi được tiếp nhận.',
          ],
        ].map(([number, title, description]) => (
          <li key={number}>
            <span>{number}</span>
            <div>
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
          </li>
        ))}
      </ol>
      <a
        className={`${buttonClassName()} w-full justify-center`}
        href={MOBILE_APP_DOWNLOAD_URL}
        download
      >
        <Download aria-hidden="true" size={18} /> Tải ứng dụng Android
      </a>
      <p className="registration-note">
        APK · Android 7.0 trở lên. Tạo tài khoản chưa đồng nghĩa với việc trở thành hội viên.
      </p>
    </AuthCard>
  );
}
