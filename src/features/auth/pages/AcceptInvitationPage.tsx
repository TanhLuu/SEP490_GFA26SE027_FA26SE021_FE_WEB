import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PasswordField, TextField, TEXT_LINK_CLASS } from '@/shared/ui';
import { invitationApi, type InvitationInspection } from '../api/invitationApi';
import { authPaths } from '../authPaths';
import { AuthCard } from '../components/AuthCard';
import { PasswordRequirements } from '../components/PasswordRequirements';
import { useActionTokenFromUrl } from '../hooks/useActionTokenFromUrl';
import { getAuthErrorMessage, toAuthError } from '../model/authErrorMessages';
import {
  hasErrors,
  validateActionToken,
  validateDisplayName,
  validateNewPassword,
  validatePasswordConfirmation,
  type FieldErrors,
} from '../model/validation';

export function AcceptInvitationPage() {
  const { status } = useAuth();
  const tokenFromLink = useActionTokenFromUrl();
  const [token, setToken] = useState(tokenFromLink);
  const [invitation, setInvitation] = useState<InvitationInspection | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<
    FieldErrors<'token' | 'displayName' | 'password' | 'confirmation'>
  >({});
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);
  const inspect = useSubmitAction((signal) => invitationApi.inspect(token.trim(), signal));
  const accept = useSubmitAction((signal) =>
    status === 'authenticated'
      ? invitationApi.accept(token.trim(), signal)
      : invitationApi.register(token.trim(), displayName.trim(), password, signal),
  );
  const busy = status === 'loading' || inspect.pending || accept.pending;

  async function inspectInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = { token: validateActionToken(token) };
    setErrors(validation);
    if (hasErrors(validation)) return;
    setError('');
    const result = await inspect.run();
    if (result.status === 'success') {
      if (result.value.valid) setInvitation(result.value);
      else setError('Lời mời không còn hiệu lực. Vui lòng yêu cầu lời mời mới.');
    }
    if (result.status === 'error') setError(getAuthErrorMessage(toAuthError(result.error)));
  }
  async function acceptInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation =
      status === 'authenticated'
        ? {}
        : {
            displayName: validateDisplayName(displayName),
            password: validateNewPassword(password),
            confirmation: validatePasswordConfirmation(password, confirmation),
          };
    setErrors(validation);
    if (hasErrors(validation)) return;
    setError('');
    const result = await accept.run();
    if (result.status === 'success') {
      setAccepted(true);
      setToken('');
      setPassword('');
      setConfirmation('');
    }
    if (result.status === 'error') setError(getAuthErrorMessage(toAuthError(result.error)));
  }
  return (
    <AuthCard
      title="Nhận lời mời nhân viên"
      description="Kiểm tra lời mời trước khi xác nhận tham gia."
      footer={
        <Link to={authPaths.login} className={TEXT_LINK_CLASS}>
          Đăng nhập
        </Link>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {accepted ? (
          <Alert tone="success">Đã nhận lời mời. Đăng nhập lại để cập nhật quyền truy cập.</Alert>
        ) : !invitation ? (
          <form onSubmit={inspectInvitation} noValidate className="flex flex-col gap-4">
            {!tokenFromLink ? (
              <TextField
                label="Mã lời mời"
                required
                spellCheck={false}
                disabled={busy}
                value={token}
                onChange={(event) => setToken(event.target.value)}
                autoComplete="off"
                error={errors.token}
              />
            ) : errors.token ? (
              <Alert tone="danger">{errors.token}</Alert>
            ) : null}
            <Button type="submit" loading={inspect.pending} disabled={busy}>
              Kiểm tra lời mời
            </Button>
          </form>
        ) : (
          <>
            <p>
              Email được mời: <strong>{invitation.inviteeEmail}</strong>
            </p>
            <p>Vai trò: {invitation.role.name}</p>
            {status !== 'authenticated' && invitation.accountExists ? (
              <Alert>
                Hãy đăng nhập bằng email được mời, rồi mở lại liên kết gốc trong email để xác nhận.
              </Alert>
            ) : (
              <form onSubmit={acceptInvitation} noValidate className="flex flex-col gap-4">
                {status !== 'authenticated' ? (
                  <>
                    <TextField
                      label="Họ và tên"
                      required
                      disabled={busy}
                      autoComplete="name"
                      maxLength={150}
                      value={displayName}
                      onChange={(event) => setDisplayName(event.target.value)}
                      error={errors.displayName}
                    />
                    <PasswordField
                      label="Mật khẩu mới"
                      required
                      disabled={busy}
                      autoComplete="new-password"
                      maxLength={128}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      error={errors.password}
                      aria-describedby="invitation-password-rules"
                    />
                    <PasswordField
                      label="Nhập lại mật khẩu mới"
                      required
                      disabled={busy}
                      autoComplete="new-password"
                      maxLength={128}
                      value={confirmation}
                      onChange={(event) => setConfirmation(event.target.value)}
                      error={errors.confirmation}
                    />
                    <PasswordRequirements id="invitation-password-rules" password={password} />
                  </>
                ) : (
                  <p>Xác nhận bằng tài khoản đang đăng nhập với email được mời.</p>
                )}
                <Button type="submit" loading={accept.pending} disabled={busy}>
                  Nhận lời mời
                </Button>
              </form>
            )}
          </>
        )}
      </div>
    </AuthCard>
  );
}
