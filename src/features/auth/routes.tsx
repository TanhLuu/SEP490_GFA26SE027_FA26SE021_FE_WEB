import type { RouteObject } from 'react-router';
import { seoHandle } from '@/core/seo/routeSeo';
import { authPaths } from './authPaths';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { MfaChallengePage } from './pages/MfaChallengePage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { RegistrationGuidePage } from './pages/RegistrationGuidePage';

/** Routes only meaningful while signed out; the app router wraps them in a guest-only guard. */
export const authGuestRoutes: RouteObject[] = [
  {
    path: authPaths.register,
    element: <RegistrationGuidePage />,
    handle: seoHandle({
      title: 'Đăng ký doanh nghiệp',
      description:
        'Hướng dẫn tạo tài khoản doanh nghiệp và tham gia hiệp hội trên ứng dụng BizConnect Android.',
    }),
  },
  {
    path: authPaths.login,
    element: <LoginPage />,
    handle: seoHandle({
      title: 'Đăng nhập',
      description: 'Đăng nhập BizConnect dành cho quản trị nền tảng và hiệp hội.',
    }),
  },
  {
    path: authPaths.mfa,
    element: <MfaChallengePage />,
    handle: seoHandle({
      title: 'Xác thực hai lớp',
      description: 'Nhập mã xác thực để hoàn tất đăng nhập BizConnect.',
    }),
  },
  {
    path: authPaths.forgotPassword,
    element: <ForgotPasswordPage />,
    handle: seoHandle({
      title: 'Quên mật khẩu',
      description: 'Nhận liên kết đặt lại mật khẩu tài khoản BizConnect qua email.',
    }),
  },
];

/** Email-link targets that must work whether or not a session exists in this browser. */
export const authPublicRoutes: RouteObject[] = [
  {
    path: authPaths.verifyEmail,
    element: <VerifyEmailPage />,
    handle: seoHandle({
      title: 'Xác minh email',
      description: 'Xác minh địa chỉ email của tài khoản BizConnect.',
    }),
  },
  {
    path: authPaths.resetPassword,
    element: <ResetPasswordPage />,
    handle: seoHandle({
      title: 'Đặt lại mật khẩu',
      description: 'Tạo mật khẩu mới cho tài khoản BizConnect.',
    }),
  },
];
