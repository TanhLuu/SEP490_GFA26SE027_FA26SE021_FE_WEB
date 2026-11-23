import { useState, type FormEvent } from 'react';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, TextField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import { normalizeEmail, validateEmail } from '../model/validation';

export function ResendVerificationForm({
  initialEmail = '',
  editable = true,
}: {
  initialEmail?: string;
  editable?: boolean;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string>();
  const [error, setError] = useState<AppError | null>(null);
  const [sent, setSent] = useState(false);
  const { run, pending } = useSubmitAction((signal, value: string) =>
    authApi.resendVerification(value, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const validation = validateEmail(email);
    setEmailError(validation);
    if (validation) return;
    setError(null);
    setSent(false);
    const result = await run(normalizeEmail(email));
    if (result.status === 'success') setSent(true);
    if (result.status === 'error') setError(toAuthError(result.error));
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h2 className="text-title text-fg">Chưa nhận được mã?</h2>
      <p className="text-body text-fg-secondary">
        Kiểm tra thư rác, hoặc yêu cầu gửi mã mới. Mã có hiệu lực 24 giờ và ngừng dùng được sau 5
        lần nhập sai.
      </p>
      {sent ? (
        <Alert tone="success">
          Nếu tài khoản đủ điều kiện, mã xác minh mới sẽ được gửi tới email này. Vui lòng kiểm tra
          hộp thư.
        </Alert>
      ) : null}
      {error ? <Alert tone="danger">{getAuthErrorMessage(error)}</Alert> : null}
      {editable ? (
        <TextField
          label="Email đăng ký"
          type="email"
          name="email"
          autoComplete="email"
          required
          disabled={pending}
          value={email}
          error={emailError}
          onChange={(event) => {
            setEmail(event.target.value);
            setSent(false);
          }}
        />
      ) : emailError ? (
        <Alert tone="danger">{emailError}</Alert>
      ) : null}
      <Button type="submit" variant="primary" fullWidth loading={pending}>
        Gửi lại mã
      </Button>
    </form>
  );
}
