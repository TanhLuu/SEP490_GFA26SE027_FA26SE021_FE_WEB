import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { useAuth, useAuthSession, type SignedOutReason } from '@/core/auth';
import type { AppError } from '@/core/errors';
import { useTenantSite } from '@/core/tenantSite';
import { MOBILE_APP_DOWNLOAD_URL } from '@/shared/constants/mobileApp';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PasswordField, TEXT_LINK_CLASS, TextField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import { BrandImage } from '@/shared/ui/BrandImage';
import { getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import { browserDevice } from '../model/browserDevice';
import { readAuthNavigationState, type LoginNotice } from '../model/navigationState';
import type { LoginRequestDto } from '../model/types';
import {
  hasErrors,
  normalizeEmail,
  validateEmail,
  validateLoginPassword,
  type FieldErrors,
} from '../model/validation';

type LoginField = 'email' | 'password';

const SIGNED_OUT_MESSAGES: Record<SignedOutReason, string | null> = {
  signed_out: null,
  session_expired: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  security_changed:
    'Thiết lập bảo mật đã thay đổi và mọi phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại.',
  device_revoked:
    'Bạn đã thu hồi thiết bị này nên đã được đăng xuất. Đăng nhập lại nếu muốn dùng tiếp.',
};

const NOTICE_MESSAGES: Record<LoginNotice, string> = {
  email_verified: 'Email đã được xác thực. Bạn có thể đăng nhập.',
  password_reset: 'Mật khẩu đã được đặt lại. Vui lòng đăng nhập bằng mật khẩu mới.',
  initial_password_changed:
    'Mật khẩu ban đầu đã được cập nhật. Vui lòng đăng nhập lại bằng mật khẩu mới.',
  business_mobile_only:
    'Tài khoản doanh nghiệp sử dụng ứng dụng BizConnect trên điện thoại. Tải ứng dụng rồi đăng nhập bằng tài khoản này.',
};

export function LoginPage() {
  const session = useAuthSession();
  const { signedOutReason } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationState = readAuthNavigationState(location.state);
  const portal = useTenantSite();

  const [email, setEmail] = useState(navigationState.email ?? '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<LoginField>>({});
  const [formError, setFormError] = useState<AppError | null>(null);

  const { run, pending } = useSubmitAction(async (signal, credentials: LoginRequestDto) => {
    const outcome = await authApi.login(credentials, signal);
    if (outcome.kind === 'challenge') {
      session.beginChallenge(outcome.challenge);
      await navigate(authPaths.mfa, {
        state: { from: navigationState.from, email: normalizeEmail(credentials.email) },
      });
      return;
    }
    // Establishing the session flips auth status; the guest-only guard then restores the target route.
    await session.establish(outcome.pair);
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: FieldErrors<LoginField> = {
      email: validateEmail(email),
      password: validateLoginPassword(password),
    };
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setFormError(null);
    const result = await run({ email: normalizeEmail(email), password, device: browserDevice() });
    if (result.status === 'error') {
      setFormError(toAuthError(result.error));
      setPassword('');
    }
  }

  const notice =
    navigationState.notice !== undefined
      ? NOTICE_MESSAGES[navigationState.notice]
      : signedOutReason
        ? SIGNED_OUT_MESSAGES[signedOutReason]
        : null;

  return (
    <AuthCard
      title={portal.status === 'resolved' ? `Đăng nhập ${portal.site.displayName}` : 'Đăng nhập'}
      description={
        portal.status === 'resolved'
          ? `Cổng hội viên ${portal.site.shortName ?? portal.site.displayName} trên BizConnect.`
          : 'Dành cho quản trị nền tảng, quản trị hiệp hội và nhân sự được phân quyền.'
      }
      footer={
        <>
          <p>
            Doanh nghiệp:{' '}
            <a href={MOBILE_APP_DOWNLOAD_URL} download className={TEXT_LINK_CLASS}>
              Tải ứng dụng BizConnect
            </a>
          </p>
          <p>
            Chưa có tài khoản? <Link to={authPaths.register}>Xem hướng dẫn đăng ký</Link>.
          </p>
        </>
      }
    >
      {portal.status === 'resolved' && portal.site.logoUrl ? (
        <BrandImage
          src={portal.site.logoUrl}
          alt={`Logo ${portal.site.displayName}`}
          className="mb-5 h-16 max-w-48 object-contain"
        />
      ) : null}
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
        {portal.status === 'unknown' ? (
          <Alert tone="warning">
            Không tìm thấy hiệp hội tại địa chỉ này. Bạn vẫn có thể đăng nhập vào BizConnect.
          </Alert>
        ) : null}
        {notice && !formError ? (
          <Alert
            tone="info"
            action={
              navigationState.notice === 'business_mobile_only' ? (
                <a href={MOBILE_APP_DOWNLOAD_URL} download className={TEXT_LINK_CLASS}>
                  Tải ứng dụng
                </a>
              ) : undefined
            }
          >
            {notice}
          </Alert>
        ) : null}
        {formError ? (
          <Alert
            tone="danger"
            title="Không thể đăng nhập"
            action={
              formError.code === 'EMAIL_VERIFICATION_REQUIRED' ? (
                <Link
                  to={authPaths.verifyEmail}
                  state={{ email: normalizeEmail(email) }}
                  className={TEXT_LINK_CLASS}
                >
                  Xác thực email
                </Link>
              ) : undefined
            }
          >
            {getAuthErrorMessage(formError)}
          </Alert>
        ) : null}

        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          autoFocus
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
        />
        <PasswordField
          label="Mật khẩu"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
        />
        <div className="-mt-1 text-right text-xs">
          <Link to={authPaths.forgotPassword} className={TEXT_LINK_CLASS}>
            Quên mật khẩu?
          </Link>
        </div>
        <Button type="submit" loading={pending} fullWidth className="mt-1">
          {pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
          {!pending ? <ArrowUpRight aria-hidden="true" /> : null}
        </Button>
      </form>
    </AuthCard>
  );
}
