import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PasswordField, TEXT_LINK_CLASS, TextField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import { PasswordRequirements } from '../components/PasswordRequirements';
import { fieldForErrorCode, getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import {
  hasErrors,
  normalizeEmail,
  validateEmail,
  validateNewPassword,
  validatePasswordConfirmation,
  validateTotpCode,
  type FieldErrors,
} from '../model/validation';

const PASSWORD_RULES_ID = 'reset-password-rules';

type ResetField = 'email' | 'code' | 'password' | 'confirmPassword';

/**
 * New password with the 6-digit code from the reset email. The email's link opens this page with the
 * email and code filled in (`?email=…&code=…`); otherwise they are typed.
 */
export function ResetPasswordPage() {
  const session = useAuthSession();
  const { status } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const linkCode = params.get('code') ?? '';
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [code, setCode] = useState(/^\d{6}$/.test(linkCode) ? linkCode : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<ResetField>>({});
  const [formError, setFormError] = useState<AppError | null>(null);

  const { run, pending } = useSubmitAction(
    (signal, request: { email: string; code: string; newPassword: string }) =>
      authApi.resetPassword(request.email, request.code, request.newPassword, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: FieldErrors<ResetField> = {
      email: validateEmail(email),
      code: validateTotpCode(code),
      password: validateNewPassword(password),
      confirmPassword: validatePasswordConfirmation(password, confirmPassword),
    };
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setFormError(null);
    const result = await run({
      email: normalizeEmail(email),
      code: code.trim(),
      newPassword: password,
    });
    if (result.status === 'success') {
      // IAM revokes every session of the account on reset; drop any local session in this tab too.
      if (status === 'authenticated') await session.logout();
      await navigate(authPaths.login, { replace: true, state: { notice: 'password_reset' } });
      return;
    }
    if (result.status === 'error') {
      const error = toAuthError(result.error);
      if (fieldForErrorCode(error.code) === 'password') {
        setFieldErrors({ password: getAuthErrorMessage(error) });
      } else {
        setFormError(error);
      }
    }
  }

  const codeProblem =
    formError?.code === 'INVALID_VERIFICATION_CODE' ||
    formError?.code === 'VERIFICATION_CODE_LOCKED';

  return (
    <AuthCard
      title="Đặt lại mật khẩu"
      description="Nhập mã 6 số trong email đặt lại mật khẩu và mật khẩu mới. Mọi phiên đăng nhập hiện có sẽ tự động đăng xuất."
      footer={
        <Link to={authPaths.login} className={TEXT_LINK_CLASS}>
          Quay lại đăng nhập
        </Link>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
        {formError ? (
          <Alert
            tone="danger"
            title="Không thể đặt lại mật khẩu"
            action={
              codeProblem ? (
                <Link to={authPaths.forgotPassword} className={TEXT_LINK_CLASS}>
                  Gửi mã mới
                </Link>
              ) : undefined
            }
          >
            {getAuthErrorMessage(formError)}
          </Alert>
        ) : null}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <TextField
            label="Email"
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
            label="Mã đặt lại (6 số)"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            disabled={pending}
            value={code}
            error={fieldErrors.code}
            hint="Hết hạn sau 30 phút; ngừng dùng được sau 5 lần sai."
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <PasswordField
            label="Mật khẩu mới"
            name="newPassword"
            autoComplete="new-password"
            required
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
            aria-describedby={PASSWORD_RULES_ID}
          />
          <PasswordField
            label="Nhập lại mật khẩu mới"
            name="confirmPassword"
            autoComplete="new-password"
            required
            maxLength={128}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            error={fieldErrors.confirmPassword}
          />
          <div className="sm:col-span-2">
            <PasswordRequirements id={PASSWORD_RULES_ID} password={password} />
          </div>
        </div>
        <Button type="submit" loading={pending} fullWidth>
          {pending ? 'Đang cập nhật…' : 'Đặt lại mật khẩu'}
        </Button>
      </form>
    </AuthCard>
  );
}
