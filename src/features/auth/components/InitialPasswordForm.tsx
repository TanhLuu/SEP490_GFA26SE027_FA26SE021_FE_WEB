import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuthSession, type MfaChallenge } from '@/core/auth';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PasswordField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import { PasswordRequirements } from './PasswordRequirements';
import { fieldForErrorCode, getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import { validateNewPassword, validatePasswordConfirmation } from '../model/validation';
import { readAuthNavigationState } from '../model/navigationState';

const PASSWORD_RULES_ID = 'initial-password-rules';

interface InitialPasswordFormProps {
  challenge: MfaChallenge;
  onRestart: () => void;
}

export function InitialPasswordForm({ challenge, onRestart }: InitialPasswordFormProps) {
  const session = useAuthSession();
  const location = useLocation();
  const navigate = useNavigate();
  const email = readAuthNavigationState(location.state).email;
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [passwordError, setPasswordError] = useState<string>();
  const [confirmationError, setConfirmationError] = useState<string>();
  const [formError, setFormError] = useState<AppError | null>(null);
  const { run, pending } = useSubmitAction((signal, value: string) =>
    authApi.completeInitialPassword(challenge.challengeToken, value, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextPasswordError = validateNewPassword(password);
    const nextConfirmationError = validatePasswordConfirmation(password, confirmation);
    setPasswordError(nextPasswordError);
    setConfirmationError(nextConfirmationError);
    if (nextPasswordError || nextConfirmationError) return;

    setFormError(null);
    const result = await run(password);
    if (result.status === 'success') {
      session.cancelChallenge();
      await navigate(authPaths.login, {
        replace: true,
        state: { notice: 'initial_password_changed', email },
      });
      return;
    }
    if (result.status === 'error') {
      const error = toAuthError(result.error);
      if (fieldForErrorCode(error.code) === 'password') {
        setPasswordError(getAuthErrorMessage(error));
      } else {
        setFormError(error);
      }
      setPassword('');
      setConfirmation('');
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      {formError ? (
        <Alert tone="danger" title="Không thể cập nhật mật khẩu">
          {getAuthErrorMessage(formError)}
        </Alert>
      ) : null}
      <PasswordField
        label="Mật khẩu mới"
        name="newPassword"
        autoComplete="new-password"
        autoFocus
        required
        maxLength={128}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={passwordError}
        aria-describedby={PASSWORD_RULES_ID}
      />
      <PasswordRequirements id={PASSWORD_RULES_ID} password={password} />
      <PasswordField
        label="Nhập lại mật khẩu mới"
        name="confirmPassword"
        autoComplete="new-password"
        required
        maxLength={128}
        value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        error={confirmationError}
      />
      <p className="text-caption text-fg-secondary">
        Sau khi đổi mật khẩu, hãy đăng nhập lại. Nếu tài khoản cần bật xác thực hai lớp, bước quét
        mã QR sẽ tiếp tục sau đó.
      </p>
      <Button type="submit" loading={pending} fullWidth>
        {pending ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'}
      </Button>
      <Button type="button" variant="ghost" onClick={onRestart} disabled={pending}>
        Hủy và quay lại đăng nhập
      </Button>
    </form>
  );
}
