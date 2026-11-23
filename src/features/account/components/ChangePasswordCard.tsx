import { useId, useState, type FormEvent } from 'react';
import { useAuthSession } from '@/core/auth';
import { normalizeError, type AppError } from '@/core/errors';
import {
  hasErrors,
  PasswordRequirements,
  validateNewPassword,
  validatePasswordConfirmation,
  type FieldErrors,
} from '@/features/auth';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PasswordField } from '@/shared/ui';
import { accountApi } from '../api/accountApi';
import { getAccountErrorMessage } from '../model/accountErrorMessages';
import { SettingsCard } from './SettingsCard';

type PasswordFormField = 'currentPassword' | 'newPassword' | 'confirmation';

/** Change password. IAM revokes every session on success, so the user signs in again. */
export function ChangePasswordCard() {
  const session = useAuthSession();
  const requirementsId = useId();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<PasswordFormField>>({});
  const [error, setError] = useState<AppError | null>(null);
  const change = useSubmitAction((signal, current: string, next: string) =>
    accountApi.changePassword(current, next, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: FieldErrors<PasswordFormField> = {
      currentPassword: currentPassword ? undefined : 'Vui lòng nhập mật khẩu hiện tại.',
      newPassword: validateNewPassword(newPassword),
      confirmation: validatePasswordConfirmation(newPassword, confirmation),
    };
    setFieldErrors(errors);
    if (hasErrors(errors)) return;
    setError(null);

    const result = await change.run(currentPassword, newPassword);
    if (result.status === 'success') {
      // Every session (including this one) was revoked by IAM.
      session.endAfterSecurityChange();
      return;
    }
    if (result.status !== 'error') return;
    const appError = normalizeError(result.error);
    const message = getAccountErrorMessage(appError);
    if (appError.code === 'CURRENT_PASSWORD_INVALID') {
      setFieldErrors({ currentPassword: message });
      setCurrentPassword('');
    } else if (appError.code === 'PASSWORD_UNCHANGED' || appError.code?.startsWith('PASSWORD_')) {
      setFieldErrors({ newPassword: message });
    } else {
      setError(appError);
    }
  }

  return (
    <SettingsCard
      icon="key"
      title="Đổi mật khẩu"
      description="Sau khi đổi mật khẩu, mọi phiên đăng nhập (kể cả phiên này) sẽ kết thúc và bạn cần đăng nhập lại."
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error ? <Alert tone="danger">{getAccountErrorMessage(error)}</Alert> : null}
        <PasswordField
          label="Mật khẩu hiện tại"
          name="currentPassword"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          error={fieldErrors.currentPassword}
        />
        <PasswordField
          label="Mật khẩu mới"
          name="newPassword"
          autoComplete="new-password"
          required
          maxLength={128}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          error={fieldErrors.newPassword}
          aria-describedby={requirementsId}
        />
        <PasswordRequirements id={requirementsId} password={newPassword} />
        <PasswordField
          label="Nhập lại mật khẩu mới"
          name="confirmation"
          autoComplete="new-password"
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          error={fieldErrors.confirmation}
        />
        <div className="flex justify-end">
          <Button type="submit" loading={change.pending}>
            Đổi mật khẩu
          </Button>
        </div>
      </form>
    </SettingsCard>
  );
}
