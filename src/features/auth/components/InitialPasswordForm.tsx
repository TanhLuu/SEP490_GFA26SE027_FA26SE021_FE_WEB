import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAuthSession, type MfaChallenge } from '@/core/auth';
import { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PasswordField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { authPaths } from '../authPaths';
import {
  getAuthErrorMessage,
  TERMINAL_CHALLENGE_CODES,
  toAuthError,
} from '../model/authErrorMessages';
import {
  hasErrors,
  validateNewPassword,
  validatePasswordConfirmation,
  type FieldErrors,
} from '../model/validation';
import { PasswordRequirements } from './PasswordRequirements';

export function InitialPasswordForm({
  challenge,
  onRestart,
}: {
  challenge: MfaChallenge;
  onRestart: () => void;
}) {
  const session = useAuthSession();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<FieldErrors<'password' | 'confirmation'>>({});
  const [error, setError] = useState<AppError | null>(null);
  const { run, pending } = useSubmitAction((signal, value: string) =>
    authApi.completeInitialPassword(challenge.challengeToken, value, signal),
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = {
      password: validateNewPassword(password),
      confirmation: validatePasswordConfirmation(password, confirmation),
    };
    setErrors(next);
    if (hasErrors(next)) return;
    if (Date.parse(challenge.expiresAt) <= Date.now()) {
      setError(new AppError({ category: 'unauthorized', code: 'MFA_CHALLENGE_INVALID' }));
      return;
    }
    setError(null);
    const result = await run(password);
    if (result.status === 'error') setError(toAuthError(result.error));
    if (result.status === 'success') {
      setPassword('');
      setConfirmation('');
      session.cancelChallenge();
      await navigate(authPaths.login, { replace: true, state: { notice: 'password_reset' } });
    }
  }

  const terminal = error?.code !== undefined && TERMINAL_CHALLENGE_CODES.has(error.code);
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3">
      {error ? (
        <Alert
          tone="danger"
          action={
            terminal ? (
              <Button variant="outline" onClick={onRestart}>
                Đăng nhập lại
              </Button>
            ) : undefined
          }
        >
          {getAuthErrorMessage(error)}
        </Alert>
      ) : null}
      <PasswordField
        label="Mật khẩu mới"
        name="newPassword"
        autoComplete="new-password"
        autoFocus
        required
        maxLength={128}
        disabled={pending || terminal}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={errors.password}
        aria-describedby="initial-password-rules"
      />
      <PasswordField
        label="Nhập lại mật khẩu mới"
        name="confirmPassword"
        autoComplete="new-password"
        required
        maxLength={128}
        disabled={pending || terminal}
        value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        error={errors.confirmation}
      />
      <PasswordRequirements id="initial-password-rules" password={password} />
      <Button type="submit" loading={pending} disabled={terminal} fullWidth>
        Đổi mật khẩu
      </Button>
    </form>
  );
}
