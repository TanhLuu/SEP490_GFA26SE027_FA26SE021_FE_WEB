import type { RouteObject } from 'react-router';
import { LoadingBlock } from '@/shared/ui';
import { authPaths } from './authPaths';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { MfaChallengePage } from './pages/MfaChallengePage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';

/** Routes only meaningful while signed out; the app router wraps them in a guest-only guard. */
export const authGuestRoutes: RouteObject[] = [
  { path: authPaths.login, element: <LoginPage /> },
  { path: authPaths.mfa, element: <MfaChallengePage /> },
  { path: authPaths.register, element: <RegisterPage /> },
  { path: authPaths.forgotPassword, element: <ForgotPasswordPage /> },
];

/** Email-link targets that must work whether or not a session exists in this browser. */
export const authPublicRoutes: RouteObject[] = [
  {
    path: authPaths.acceptInvitation,
    hydrateFallbackElement: <LoadingBlock label="Đang tải lời mời…" />,
    lazy: async () => ({
      Component: (await import('./pages/AcceptInvitationPage')).AcceptInvitationPage,
    }),
  },
  { path: authPaths.verifyEmail, element: <VerifyEmailPage /> },
  { path: authPaths.resetPassword, element: <ResetPasswordPage /> },
];
