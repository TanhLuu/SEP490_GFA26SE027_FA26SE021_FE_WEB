import { useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, TEXT_LINK_CLASS, TextField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import '../components/AuthExperience.css';
import { ResendVerificationForm } from '../components/ResendVerificationForm';
import { getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import { readAuthNavigationState } from '../model/navigationState';
import { normalizeEmail, validateEmail, validateTotpCode } from '../model/validation';

/** Email verification with the 6-digit code IAM emails at registration (or resends). */
export function VerifyEmailPage() {
  const location = useLocation();
  const [params] = useSearchParams();
  const { email: stateEmail = '' } = readAuthNavigationState(location.state);
  const [email, setEmail] = useState(stateEmail || params.get('email') || '');
  const [code, setCode] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; code?: string }>({});
  const [error, setError] = useState<AppError | null>(null);
  const [verified, setVerified] = useState(false);

  const { run, pending } = useSubmitAction((signal, value: { email: string; code: string }) =>
    authApi.verifyEmail(value.email, value.code, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const errors = { email: validateEmail(email), code: validateTotpCode(code) };
    setFieldErrors(errors);
    if (errors.email || errors.code) return;
    setError(null);
    const result = await run({ email: normalizeEmail(email), code: code.trim() });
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
            state={{ notice: 'email_verified', email: normalizeEmail(email) || undefined }}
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
      description="Nhập mã 6 số BizConnect đã gửi tới email đăng ký của bạn."
      footer={
        <Link to={authPaths.login} className={TEXT_LINK_CLASS}>
          Quay lại đăng nhập
        </Link>
      }
    >
      <div className="flex flex-col gap-4">
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
          {error ? (
            <Alert tone="danger" title="Chưa thể xác thực email">
              {getAuthErrorMessage(error)}
            </Alert>
          ) : null}
          <TextField
            label="Email đăng ký"
            type="email"
            name="email"
            autoComplete="email"
            required
            disabled={pending}
            value={email}
            error={fieldErrors.email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <TextField
            label="Mã xác minh (6 số)"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            disabled={pending}
            value={code}
            error={fieldErrors.code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <Button type="submit" loading={pending} fullWidth>
            {pending ? 'Đang xác thực…' : 'Xác thực email'}
          </Button>
        </form>
        <div className="border-t border-border pt-4">
          <ResendVerificationForm initialEmail={email} />
        </div>
      </div>
    </AuthCard>
  );
}
