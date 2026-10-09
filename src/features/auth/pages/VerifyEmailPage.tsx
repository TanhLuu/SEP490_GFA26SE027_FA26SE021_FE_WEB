import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, TEXT_LINK_CLASS, TextField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import { useActionTokenFromUrl } from '../hooks/useActionTokenFromUrl';
import { getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import { readAuthNavigationState } from '../model/navigationState';
import { normalizeEmail, validateActionToken, validateEmail } from '../model/validation';

function ResendVerificationForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [error, setError] = useState<AppError | null>(null);
  const [sent, setSent] = useState(false);
  const { run, pending } = useSubmitAction((signal, value: string) =>
    authApi.resendVerification(value, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateEmail(email);
    setEmailError(validation);
    if (validation) return;
    setError(null);
    const result = await run(normalizeEmail(email));
    if (result.status === 'success') setSent(true);
    if (result.status === 'error') setError(toAuthError(result.error));
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h2 className="text-title text-fg">Chưa nhận được email?</h2>
      {sent ? (
        <Alert tone="success">
          Nếu tài khoản đủ điều kiện, hướng dẫn xác thực sẽ được gửi tới email này. Vui lòng kiểm
          tra hộp thư (kể cả thư rác).
        </Alert>
      ) : null}
      {error ? <Alert tone="danger">{getAuthErrorMessage(error)}</Alert> : null}
      <TextField
        label="Email đăng ký"
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={emailError}
      />
      <Button type="submit" variant="outline" loading={pending}>
        Gửi lại email xác thực
      </Button>
    </form>
  );
}

export function VerifyEmailPage() {
  const location = useLocation();
  const { email: initialEmail = '' } = readAuthNavigationState(location.state);
  const tokenFromLink = useActionTokenFromUrl();
  const [token, setToken] = useState(tokenFromLink);
  const [tokenError, setTokenError] = useState<string | undefined>();
  const [error, setError] = useState<AppError | null>(null);
  const [verified, setVerified] = useState(false);

  const { run, pending } = useSubmitAction((signal, value: string) =>
    authApi.verifyEmail(value, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateActionToken(token);
    setTokenError(validation);
    if (validation) return;
    setError(null);
    const result = await run(token.trim());
    if (result.status === 'success') setVerified(true);
    if (result.status === 'error') setError(toAuthError(result.error));
  }

  if (verified) {
    return (
      <AuthCard title="Email đã được xác thực">
        <div className="flex flex-col gap-4">
          <Alert tone="success">Tài khoản của bạn đã được kích hoạt.</Alert>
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
      title="Xác thực email"
      description={
        tokenFromLink
          ? 'Nhấn nút bên dưới để hoàn tất xác thực email.'
          : 'Nhập mã xác thực trong email BizConnect đã gửi cho bạn.'
      }
      footer={
        <Link to={authPaths.login} className={TEXT_LINK_CLASS}>
          Quay lại đăng nhập
        </Link>
      }
    >
      <div className="flex flex-col gap-4">
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
          {error ? (
            <Alert tone="danger" title="Không thể xác thực">
              {getAuthErrorMessage(error)}
            </Alert>
          ) : null}
          {tokenFromLink ? null : (
            <TextField
              label="Mã xác thực"
              name="token"
              autoComplete="off"
              spellCheck={false}
              required
              value={token}
              onChange={(event) => setToken(event.target.value)}
              error={tokenError}
            />
          )}
          {tokenFromLink && tokenError ? <Alert tone="danger">{tokenError}</Alert> : null}
          <Button type="submit" loading={pending} fullWidth>
            {pending ? 'Đang xác thực…' : 'Xác thực email'}
          </Button>
        </form>
        <div className="border-t border-[#E2E7ED] pt-4">
          <ResendVerificationForm initialEmail={initialEmail} />
        </div>
      </div>
    </AuthCard>
  );
}
