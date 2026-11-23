import { useState, type FormEvent } from 'react';
import { useAuthSession, type MfaChallenge } from '@/core/auth';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, TextField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import { groupManualKey, useQrDataUrl } from '../model/useQrDataUrl';
import {
  getAuthErrorMessage,
  TERMINAL_CHALLENGE_CODES,
  toAuthError,
} from '../model/authErrorMessages';
import type { MfaSetupResultDto } from '../model/types';
import { validateTotpCode } from '../model/validation';

export interface MfaEnrollmentFlowProps {
  challenge: MfaChallenge;
  onRestart: () => void;
}

/**
 * Mandatory TOTP enrollment during login (IAM `MFA_ENROLLMENT_REQUIRED`, applied to SUPER_ADMIN,
 * ASSOCIATION_ADMIN and association staff with a CUSTOM role). A successful OTP establishes the session immediately; recovery codes are
 * shown in an in-memory notice after routing into the authenticated application.
 */
export function MfaEnrollmentFlow({ challenge, onRestart }: MfaEnrollmentFlowProps) {
  const session = useAuthSession();
  const [setup, setSetup] = useState<MfaSetupResultDto | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [error, setError] = useState<AppError | null>(null);
  const qrDataUrl = useQrDataUrl(setup?.otpauthUri ?? null);

  const setupAction = useSubmitAction((signal) =>
    authApi.setupMfaEnrollment(challenge.challengeToken, signal),
  );
  const confirmAction = useSubmitAction(async (signal, factorId: string, value: string) => {
    const result = await authApi.confirmMfaEnrollment(
      challenge.challengeToken,
      factorId,
      value,
      signal,
    );
    await session.establish(result.tokens, result.recoveryCodes);
  });

  async function startSetup() {
    setError(null);
    const result = await setupAction.run();
    if (result.status === 'success') setSetup(result.value);
    if (result.status === 'error') setError(toAuthError(result.error));
  }

  async function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!setup) return;
    const validation = validateTotpCode(code);
    setCodeError(validation);
    if (validation) return;
    setError(null);
    const result = await confirmAction.run(setup.factorId, code);
    if (result.status === 'success') setSetup(null);
    if (result.status === 'error') {
      const appError = toAuthError(result.error);
      setError(appError);
      setCode('');
      if (appError.code === 'MFA_SETUP_NOT_FOUND') setSetup(null);
    }
  }

  const terminal = error?.code !== undefined && TERMINAL_CHALLENGE_CODES.has(error.code);
  const errorAlert = error ? (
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
  ) : null;

  if (!setup) {
    return (
      <div className="flex flex-col gap-4">
        {errorAlert}
        <p className="text-body text-fg-secondary">
          Tài khoản của bạn bắt buộc bật xác thực hai lớp. Bạn cần một ứng dụng xác thực (ví dụ
          Google Authenticator hoặc Microsoft Authenticator) trên điện thoại.
        </p>
        <Button onClick={() => void startSetup()} loading={setupAction.pending} disabled={terminal}>
          Bắt đầu thiết lập
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleConfirm} className="flex flex-col gap-4">
      {errorAlert}
      <ol className="flex list-decimal flex-col gap-3 pl-5 text-body text-fg-secondary">
        <li>Quét mã QR bằng ứng dụng xác thực, hoặc nhập khóa thủ công.</li>
        <li>Nhập mã 6 số mà ứng dụng hiển thị để xác nhận.</li>
      </ol>
      <div className="flex flex-col items-center gap-3 rounded-none border border-[#E2E7ED] bg-[#F8F9FA] p-5">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            width={192}
            height={192}
            alt="Mã QR để thêm tài khoản BizConnect vào ứng dụng xác thực"
            className="rounded-none border border-[#E2E7ED] bg-white p-2"
          />
        ) : (
          <div className="h-48 w-48 animate-pulse rounded-none bg-[#E4ECF4]" aria-hidden="true" />
        )}
        <div className="w-full text-center">
          <p className="text-caption text-fg-muted">Khóa thủ công ({setup.accountName})</p>
          <p className="break-all font-mono text-body font-semibold text-fg select-all">
            {groupManualKey(setup.manualKey)}
          </p>
        </div>
      </div>
      <TextField
        label="Mã xác thực 6 số"
        name="code"
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={6}
        required
        disabled={terminal}
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
        error={codeError}
      />
      <Button type="submit" loading={confirmAction.pending} disabled={terminal} fullWidth>
        Xác nhận và bật xác thực hai lớp
      </Button>
    </form>
  );
}
