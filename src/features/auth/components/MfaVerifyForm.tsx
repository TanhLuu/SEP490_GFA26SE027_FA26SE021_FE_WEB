import { useState, type FormEvent } from 'react';
import { useAuthSession, type MfaChallenge } from '@/core/auth';
import { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, TextField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import {
  getAuthErrorMessage,
  TERMINAL_CHALLENGE_CODES,
  toAuthError,
} from '../model/authErrorMessages';
import { validateRecoveryCode, validateTotpCode } from '../model/validation';

type Method = 'totp' | 'recovery';

export interface MfaVerifyFormProps {
  challenge: MfaChallenge;
  onRestart: () => void;
}

function isExpired(challenge: MfaChallenge): boolean {
  return Date.parse(challenge.expiresAt) <= Date.now();
}

export function MfaVerifyForm({ challenge, onRestart }: MfaVerifyFormProps) {
  const session = useAuthSession();
  const [method, setMethod] = useState<Method>('totp');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [error, setError] = useState<AppError | null>(null);
  const canUseRecovery = challenge.availableMethods.includes('RECOVERY_CODE');

  const { run, pending } = useSubmitAction(async (signal, value: string) => {
    const pair =
      method === 'totp'
        ? await authApi.verifyMfaCode(challenge.challengeToken, value, signal)
        : await authApi.verifyRecoveryCode(challenge.challengeToken, value, signal);
    await session.establish(pair);
  });

  function switchMethod(next: Method) {
    setMethod(next);
    setCode('');
    setCodeError(undefined);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = method === 'totp' ? code.trim() : code.trim().toUpperCase();
    const validation = method === 'totp' ? validateTotpCode(value) : validateRecoveryCode(value);
    setCodeError(validation);
    if (validation) return;
    if (isExpired(challenge)) {
      setError(new AppError({ category: 'unauthorized', code: 'MFA_CHALLENGE_INVALID' }));
      return;
    }
    setError(null);
    const result = await run(value);
    if (result.status === 'error') {
      setError(toAuthError(result.error));
      setCode('');
    }
  }

  const terminal = error?.code !== undefined && TERMINAL_CHALLENGE_CODES.has(error.code);

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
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
      {method === 'totp' ? (
        <TextField
          key="totp"
          label="Mã xác thực 6 số"
          name="code"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoFocus
          required
          disabled={terminal}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          error={codeError}
          hint="Mở ứng dụng xác thực (ví dụ Google Authenticator) để lấy mã."
        />
      ) : (
        <TextField
          key="recovery"
          label="Mã khôi phục"
          name="recoveryCode"
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="characters"
          autoFocus
          required
          disabled={terminal}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          error={codeError}
          hint="Mỗi mã khôi phục chỉ dùng được một lần."
        />
      )}
      <Button type="submit" loading={pending} disabled={terminal} fullWidth>
        {pending ? 'Đang xác minh…' : 'Xác minh'}
      </Button>
      {canUseRecovery ? (
        <Button
          variant="ghost"
          onClick={() => switchMethod(method === 'totp' ? 'recovery' : 'totp')}
          disabled={pending}
        >
          {method === 'totp' ? 'Dùng mã khôi phục' : 'Dùng mã từ ứng dụng xác thực'}
        </Button>
      ) : null}
      <details className="text-caption text-fg-secondary">
        <summary className="cursor-pointer text-center hover:text-fg">
          Mất cả điện thoại và mã khôi phục?
        </summary>
        <div className="mt-2 rounded-md border border-border bg-subtle p-3">
          <p>Hãy nhờ người quản trị đặt lại xác thực hai lớp cho bạn:</p>
          <ul className="mt-1 list-disc pl-5">
            <li>Nhân sự hiệp hội: liên hệ quản trị hiệp hội của bạn.</li>
            <li>Quản trị hiệp hội: liên hệ quản trị viên BizConnect.</li>
          </ul>
          <p className="mt-1">
            Sau đó bạn nhận mật khẩu tạm qua email, đặt mật khẩu mới và quét mã QR mới.
          </p>
        </div>
      </details>
    </form>
  );
}
