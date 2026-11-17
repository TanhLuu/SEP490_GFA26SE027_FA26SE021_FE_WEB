import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, buttonClassName, TEXT_LINK_CLASS, TextField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import { getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import { normalizeEmail, validateEmail } from '../model/validation';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [error, setError] = useState<AppError | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const { run, pending } = useSubmitAction((signal, value: string) =>
    authApi.forgotPassword(value, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateEmail(email);
    setEmailError(validation);
    if (validation) return;
    setError(null);
    const normalized = normalizeEmail(email);
    const result = await run(normalized);
    if (result.status === 'success') setSubmittedEmail(normalized);
    if (result.status === 'error') setError(toAuthError(result.error));
  }

  const footer = (
    <Link to={authPaths.login} className={TEXT_LINK_CLASS}>
      Quay lại đăng nhập
    </Link>
  );

  if (submittedEmail) {
    // Same message for every address: IAM deliberately does not reveal whether an account exists.
    return (
      <AuthCard title="Kiểm tra email của bạn" footer={footer} className="auth-card-system">
        <div className="flex flex-col gap-4">
          <Alert tone="success">
            Nếu <strong>{submittedEmail}</strong> thuộc một tài khoản đủ điều kiện, BizConnect sẽ
            gửi mã đặt lại mật khẩu 6 số (hiệu lực 30 phút) tới email này.
          </Alert>
          <p className="text-sm text-[var(--bc-color-text-secondary)]">
            Nhập mã ở trang đặt lại mật khẩu, hoặc bấm liên kết trong email để mở trang với mã đã
            điền sẵn.
          </p>
          <Link
            to={`${authPaths.resetPassword}?email=${encodeURIComponent(submittedEmail)}`}
            className={buttonClassName('primary')}
          >
            Nhập mã đặt lại
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Quên mật khẩu"
      description="Nhập địa chỉ email đăng ký để nhận mã đặt lại mật khẩu."
      footer={footer}
      className="auth-card-system"
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
        {error ? <Alert tone="danger">{getAuthErrorMessage(error)}</Alert> : null}
        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          autoFocus
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={emailError}
        />
        <Button type="submit" loading={pending} fullWidth>
          {pending ? 'Đang gửi…' : 'Gửi mã'}
        </Button>
      </form>
    </AuthCard>
  );
}
