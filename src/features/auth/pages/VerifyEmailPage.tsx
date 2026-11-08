import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, TEXT_LINK_CLASS } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import '../components/AuthExperience.css';
import { ResendVerificationForm } from '../components/ResendVerificationForm';
import { useActionTokenFromUrl } from '../model/useActionTokenFromUrl';
import { getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import { readAuthNavigationState } from '../model/navigationState';
import { validateActionToken } from '../model/validation';

export function VerifyEmailPage() {
  const location = useLocation();
  const { email: initialEmail = '' } = readAuthNavigationState(location.state);
  const token = useActionTokenFromUrl();
  const validLink = !!token && !validateActionToken(token);
  const [error, setError] = useState<AppError | null>(null);
  const [verified, setVerified] = useState(false);
  const invalidated = error?.code === 'INVALID_ACTION_TOKEN';

  const { run, pending } = useSubmitAction((signal, value: string) =>
    authApi.verifyEmail(value, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validLink || invalidated || pending) return;
    setError(null);
    const result = await run(token);
    if (result.status === 'success') setVerified(true);
    if (result.status === 'error') setError(toAuthError(result.error));
  }

  if (verified) {
    return (
      <AuthCard title="Email đã được xác thực" className="auth-card-system">
        <div className="flex flex-col gap-4">
          <Alert tone="success">
            Email đã được xác thực. Bạn có thể đăng nhập để hoàn thiện hồ sơ doanh nghiệp.
          </Alert>
          <Link
            to={authPaths.login}
            state={{ notice: 'email_verified', email: initialEmail || undefined }}
            className={TEXT_LINK_CLASS}
          >
            Đăng nhập ngay
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      className="auth-card-system"
      title="Xác thực email"
      description="Mở liên kết trong email BizConnect để xác thực tài khoản của bạn."
      footer={
        <Link to={authPaths.login} className={TEXT_LINK_CLASS}>
          Quay lại đăng nhập
        </Link>
      }
    >
      <div className="flex flex-col gap-4">
        {!validLink || invalidated ? (
          <Alert
            tone="warning"
            title={!token ? 'Chưa có liên kết xác thực' : 'Liên kết xác thực không còn hợp lệ'}
          >
            {!token
              ? 'Hãy mở email BizConnect và bấm liên kết xác thực. Nếu chưa nhận được email, yêu cầu gửi lại bên dưới.'
              : 'Liên kết không hợp lệ, đã được sử dụng hoặc đã hết hạn. Yêu cầu gửi lại email và mở liên kết mới.'}
          </Alert>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
            <p className="text-body text-fg-secondary">
              Nhấn nút bên dưới để xác nhận địa chỉ email của bạn.
            </p>
            {error ? (
              <Alert tone="danger" title="Chưa thể xác thực email">
                {getAuthErrorMessage(error)}
              </Alert>
            ) : null}
            <Button type="submit" loading={pending} fullWidth>
              {pending ? 'Đang xác thực…' : 'Xác thực email'}
            </Button>
          </form>
        )}
        {!validLink || invalidated ? (
          <div className="border-t border-border pt-4">
            <ResendVerificationForm initialEmail={initialEmail} />
          </div>
        ) : null}
      </div>
    </AuthCard>
  );
}
