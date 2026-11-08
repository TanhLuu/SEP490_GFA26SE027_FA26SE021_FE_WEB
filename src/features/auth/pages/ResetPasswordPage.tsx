import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PasswordField, TEXT_LINK_CLASS } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import { PasswordRequirements } from '../components/PasswordRequirements';
import { useActionTokenFromUrl } from '../model/useActionTokenFromUrl';
import { fieldForErrorCode, getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import {
  hasErrors,
  validateActionToken,
  validateNewPassword,
  validatePasswordConfirmation,
  type FieldErrors,
} from '../model/validation';

const PASSWORD_RULES_ID = 'reset-password-rules';

type ResetField = 'token' | 'password' | 'confirmPassword';

export function ResetPasswordPage() {
  const session = useAuthSession();
  const { status } = useAuth();
  const navigate = useNavigate();
  const token = useActionTokenFromUrl();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<ResetField>>({});
  const [formError, setFormError] = useState<AppError | null>(null);

  const { run, pending } = useSubmitAction(
    (signal, request: { token: string; newPassword: string }) =>
      authApi.resetPassword(request.token, request.newPassword, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: FieldErrors<ResetField> = {
      token: validateActionToken(token),
      password: validateNewPassword(password),
      confirmPassword: validatePasswordConfirmation(password, confirmPassword),
    };
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setFormError(null);
    const result = await run({ token: token.trim(), newPassword: password });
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

  if (!token.trim()) {
    return (
      <AuthCard
        title="Đặt lại mật khẩu"
        description="Mở liên kết trong email để đặt lại mật khẩu của bạn."
        footer={
          <Link to={authPaths.login} className={TEXT_LINK_CLASS}>
            Quay lại đăng nhập
          </Link>
        }
      >
        <Alert
          tone="warning"
          title="Thiếu liên kết đặt lại mật khẩu"
          action={
            <Link to={authPaths.forgotPassword} className={TEXT_LINK_CLASS}>
              Yêu cầu liên kết mới
            </Link>
          }
        >
          Vui lòng mở liên kết được gửi trong email. Nếu chưa nhận được email, hãy yêu cầu liên kết
          mới.
        </Alert>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Đặt lại mật khẩu"
      description="Thiết lập mật khẩu bảo mật mới cho tài khoản. Mọi phiên đăng nhập hiện có sẽ tự động đăng xuất."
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
              formError.code === 'INVALID_ACTION_TOKEN' ? (
                <Link to={authPaths.forgotPassword} className={TEXT_LINK_CLASS}>
                  Yêu cầu liên kết mới
                </Link>
              ) : undefined
            }
          >
            {getAuthErrorMessage(formError)}
          </Alert>
        ) : null}
        {fieldErrors.token ? (
          <Alert
            tone="danger"
            action={
              <Link to={authPaths.forgotPassword} className={TEXT_LINK_CLASS}>
                Yêu cầu liên kết mới
              </Link>
            }
          >
            {fieldErrors.token}
          </Alert>
        ) : null}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <PasswordField
            label="Mật khẩu mới"
            name="newPassword"
            autoComplete="new-password"
            autoFocus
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
