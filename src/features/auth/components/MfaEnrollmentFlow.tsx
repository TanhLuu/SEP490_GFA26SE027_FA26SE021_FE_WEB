import { useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { useAuthSession, type MfaChallenge } from '@/core/auth';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, TextField } from '@/shared/ui';
import { authApi } from '../api/authApi';
import {
  getAuthErrorMessage,
  TERMINAL_CHALLENGE_CODES,
  toAuthError,
} from '../model/authErrorMessages';
import type { MfaEnrollmentResultDto, MfaSetupResultDto } from '../model/types';
import { validateTotpCode } from '../model/validation';
import { RecoveryCodesPanel } from './RecoveryCodesPanel';

export interface MfaEnrollmentFlowProps {
  challenge: MfaChallenge;
  onRestart: () => void;
}

function groupKey(key: string): string {
  return key.replace(/(.{4})/g, '$1 ').trim();
}

/** The QR image is rendered locally; the TOTP seed is never sent to a third-party service. */
function useQrDataUrl(uri: string | null): string | null {
  const [state, setState] = useState<{ uri: string; dataUrl: string } | null>(null);
  useEffect(() => {
    if (!uri) return;
    let active = true;
    QRCode.toDataURL(uri, { margin: 1, width: 192, errorCorrectionLevel: 'M' })
      .then((dataUrl) => {
        if (active) setState({ uri, dataUrl });
      })
      .catch(() => {
        // The manual key below remains available if the QR image cannot be generated.
      });
    return () => {
      active = false;
    };
  }, [uri]);
  return state && state.uri === uri ? state.dataUrl : null;
}

/**
 * Mandatory TOTP enrollment during login (IAM `MFA_ENROLLMENT_REQUIRED`, applied to SUPER_ADMIN and
 * ASSOCIATION_ADMIN). The session is only established after the user confirms the recovery codes.
 */
export function MfaEnrollmentFlow({ challenge, onRestart }: MfaEnrollmentFlowProps) {
  const session = useAuthSession();
  const [setup, setSetup] = useState<MfaSetupResultDto | null>(null);
  const [enrollment, setEnrollment] = useState<MfaEnrollmentResultDto | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [error, setError] = useState<AppError | null>(null);
  const qrDataUrl = useQrDataUrl(setup?.otpauthUri ?? null);

  const setupAction = useSubmitAction((signal) =>
    authApi.setupMfaEnrollment(challenge.challengeToken, signal),
  );
  const confirmAction = useSubmitAction((signal, factorId: string, value: string) =>
    authApi.confirmMfaEnrollment(challenge.challengeToken, factorId, value, signal),
  );
  const finishAction = useSubmitAction((_signal, result: MfaEnrollmentResultDto) =>
    session.establish(result.tokens),
  );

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
    if (result.status === 'success') {
      setEnrollment(result.value);
      setSetup(null);
    }
    if (result.status === 'error') {
      const appError = toAuthError(result.error);
      setError(appError);
      setCode('');
      if (appError.code === 'MFA_SETUP_NOT_FOUND') setSetup(null);
    }
  }

  async function finish() {
    if (!enrollment) return;
    const result = await finishAction.run(enrollment);
    if (result.status === 'error') setError(toAuthError(result.error));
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

  if (enrollment) {
    return (
      <div className="flex flex-col gap-4">
        {errorAlert}
        <RecoveryCodesPanel
          codes={enrollment.recoveryCodes}
          onContinue={() => void finish()}
          continuing={finishAction.pending}
        />
      </div>
    );
  }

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
      <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-subtle p-4">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            width={192}
            height={192}
            alt="Mã QR để thêm tài khoản BizConnect vào ứng dụng xác thực"
            className="rounded-sm bg-surface"
          />
        ) : (
          <div className="h-48 w-48 animate-pulse rounded-sm bg-border" aria-hidden="true" />
        )}
        <div className="w-full text-center">
          <p className="text-caption text-fg-muted">Khóa thủ công ({setup.accountName})</p>
          <p className="break-all font-mono text-body font-semibold text-fg select-all">
            {groupKey(setup.manualKey)}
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
