import { useState, type FormEvent } from 'react';
import { useAuthSession } from '@/core/auth';
import { normalizeError, type AppError } from '@/core/errors';
import { groupManualKey, useQrDataUrl, validateTotpCode } from '@/features/auth';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, ConfirmDialog, PasswordField, Spinner, TextField } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { accountApi } from '../api/accountApi';
import { getAccountErrorMessage } from '../model/accountErrorMessages';
import type { MfaRecoveryDto, MfaSetupDto, MfaStatusDto } from '../model/types';
import { RecoveryCodesDialog } from './RecoveryCodesDialog';
import { SettingsCard } from './SettingsCard';

const EMPTY_STATUS: MfaStatusDto = {
  enabled: true,
  factorType: null,
  verifiedAt: null,
  recoveryCodesRemaining: 0,
  requiredByPolicy: false,
};

/** IAM refuses the setup for good after these; the user closes it and starts again. */
const SETUP_ENDED_CODES: ReadonlySet<string> = new Set([
  'MFA_SETUP_NOT_FOUND',
  'MFA_REAUTHENTICATION_REQUIRED',
]);

/** At this many unused codes or fewer the card asks for a new set. */
const FEW_RECOVERY_CODES = 2;

/** Actions that start with the current password. */
type PasswordAction = 'enable' | 'reset' | 'regenerate' | 'disable';

type Flow =
  | { step: 'idle' }
  | { step: 'scan'; mode: 'enable' | 'reset'; setup: MfaSetupDto }
  | { step: 'codes'; result: MfaRecoveryDto };

const DIALOG_COPY: Record<
  PasswordAction,
  { title: string; description: string; confirm: string; danger: boolean }
> = {
  enable: {
    title: 'Bật xác thực hai lớp',
    description: 'Nhập mật khẩu hiện tại để bắt đầu thiết lập ứng dụng xác thực.',
    confirm: 'Tiếp tục',
    danger: false,
  },
  reset: {
    title: 'Đổi ứng dụng xác thực',
    description:
      'Bạn sẽ thiết lập ứng dụng xác thực mới. Sau khi xác nhận, mọi phiên đăng nhập sẽ kết thúc.',
    confirm: 'Tiếp tục',
    danger: false,
  },
  regenerate: {
    title: 'Tạo lại mã khôi phục',
    description:
      'Các mã khôi phục cũ sẽ không còn dùng được. Mã mới sẽ hiện một lần để bạn lưu lại.',
    confirm: 'Tạo mã mới',
    danger: false,
  },
  disable: {
    title: 'Tắt xác thực hai lớp',
    description:
      'Tài khoản sẽ chỉ còn được bảo vệ bằng mật khẩu. Mọi phiên đăng nhập (kể cả phiên này) sẽ kết thúc.',
    confirm: 'Tắt xác thực hai lớp',
    danger: true,
  },
};

function ScanStep({
  setup,
  mode,
  onConfirmed,
  onCancel,
}: {
  setup: MfaSetupDto;
  mode: 'enable' | 'reset';
  onConfirmed: (result: MfaRecoveryDto) => void;
  onCancel: () => void;
}) {
  const qrDataUrl = useQrDataUrl(setup.otpauthUri);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [error, setError] = useState<AppError | null>(null);
  const confirm = useSubmitAction((signal, value: string) =>
    mode === 'enable'
      ? accountApi.confirmTotp(setup.factorId, value, signal)
      : accountApi.confirmTotpReset(setup.factorId, value, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateTotpCode(code);
    setCodeError(validation);
    if (validation) return;
    setError(null);
    const result = await confirm.run(code);
    if (result.status === 'success') onConfirmed(result.value);
    if (result.status === 'error') {
      setError(normalizeError(result.error));
      setCode('');
    }
  }

  const expired = SETUP_ENDED_CODES.has(error?.code ?? '');
  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error ? <Alert tone="danger">{getAccountErrorMessage(error)}</Alert> : null}
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-body text-fg-secondary">
        <li>Quét mã QR bằng ứng dụng xác thực, hoặc nhập khóa thủ công.</li>
        <li>Nhập mã 6 số mà ứng dụng hiển thị để xác nhận.</li>
      </ol>
      <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-subtle p-4 sm:flex-row sm:items-start">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            width={176}
            height={176}
            alt="Mã QR để thêm tài khoản BizConnect vào ứng dụng xác thực"
            className="rounded-sm bg-surface"
          />
        ) : (
          <div
            className="h-44 w-44 shrink-0 animate-pulse rounded-sm bg-border"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0 text-center sm:text-left">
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
        disabled={expired}
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
        error={codeError}
      />
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" disabled={confirm.pending} onClick={onCancel}>
          {expired ? 'Đóng' : 'Hủy'}
        </Button>
        <Button type="submit" loading={confirm.pending} disabled={expired}>
          Xác nhận
        </Button>
      </div>
    </form>
  );
}

/**
 * Self-service TOTP management. Status is loaded once per visit (MFA endpoints share a strict rate
 * limit). Secrets, codes and the password stay in component memory only.
 */
export function TwoFactorCard() {
  const session = useAuthSession();
  const mfa = useAsyncResource<MfaStatusDto>(accountApi.getMfaStatus);
  const status = mfa.data;
  const [flow, setFlow] = useState<Flow>({ step: 'idle' });
  const [dialog, setDialog] = useState<PasswordAction | null>(null);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  /** IAM wants a two-factor check from the last 10 minutes: the same dialog also asks for a code. */
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [error, setError] = useState<AppError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = useSubmitAction(async (signal, action: PasswordAction, value: string) => {
    if (needsCode) {
      await accountApi.reverify(code, signal);
      // The code counts for 10 minutes and works once, so a retry must not send it again.
      setNeedsCode(false);
      setCode('');
    }
    switch (action) {
      case 'enable':
        return { action, setup: await accountApi.setupTotp(value, signal) } as const;
      case 'reset':
        return { action, setup: await accountApi.resetTotp(value, signal) } as const;
      case 'regenerate':
        return { action, codes: await accountApi.regenerateRecoveryCodes(value, signal) } as const;
      case 'disable':
        await accountApi.disableTotp(value, signal);
        return { action } as const;
    }
  });

  function openDialog(action: PasswordAction) {
    setNotice(null);
    setDialog(action);
  }

  function closeDialog() {
    setDialog(null);
    setPassword('');
    setPasswordError(undefined);
    setNeedsCode(false);
    setCode('');
    setCodeError(undefined);
    setError(null);
  }

  async function confirmDialog() {
    if (!dialog) return;
    const missingPassword = password ? undefined : 'Vui lòng nhập mật khẩu hiện tại.';
    const invalidCode = needsCode ? validateTotpCode(code) : undefined;
    setPasswordError(missingPassword);
    setCodeError(invalidCode);
    if (missingPassword || invalidCode) return;
    setError(null);
    const result = await submit.run(dialog, password);
    if (result.status === 'success') {
      closeDialog();
      const outcome = result.value;
      if (outcome.action === 'disable') {
        session.endAfterSecurityChange();
      } else if (outcome.action === 'regenerate') {
        setFlow({ step: 'codes', result: outcome.codes });
      } else {
        setFlow({ step: 'scan', mode: outcome.action, setup: outcome.setup });
      }
      return;
    }
    if (result.status !== 'error') return;
    const failure = normalizeError(result.error);
    if (failure.code === 'MFA_REAUTHENTICATION_REQUIRED') {
      setNeedsCode(true);
    } else if (failure.code === 'CURRENT_PASSWORD_INVALID') {
      setPasswordError(getAccountErrorMessage(failure));
      setPassword('');
    } else if (failure.code === 'MFA_INVALID_CODE' || failure.code === 'MFA_CODE_REPLAYED') {
      setCodeError(getAccountErrorMessage(failure));
      setCode('');
    } else {
      setError(failure);
    }
  }

  function finishCodes(result: MfaRecoveryDto) {
    if (result.requiresReauthentication) {
      // Enabling or replacing the authenticator revoked every session in IAM.
      session.endAfterSecurityChange();
      return;
    }
    mfa.setData((current) =>
      current
        ? { ...current, recoveryCodesRemaining: result.recoveryCodes.length }
        : { ...EMPTY_STATUS, recoveryCodesRemaining: result.recoveryCodes.length },
    );
    setFlow({ step: 'idle' });
    setNotice('Đã tạo mã khôi phục mới.');
  }

  let body;
  if (!status) {
    body = mfa.error ? (
      <Alert
        tone="danger"
        action={
          <Button variant="outline" onClick={mfa.reload}>
            Thử lại
          </Button>
        }
      >
        {getAccountErrorMessage(mfa.error)}
      </Alert>
    ) : (
      <div className="flex items-center gap-2 text-body text-fg-secondary" role="status">
        <Spinner size="sm" /> Đang tải trạng thái xác thực hai lớp…
      </div>
    );
  } else if (flow.step === 'scan') {
    body = (
      <ScanStep
        setup={flow.setup}
        mode={flow.mode}
        onConfirmed={(result) => setFlow({ step: 'codes', result })}
        onCancel={() => setFlow({ step: 'idle' })}
      />
    );
  } else if (flow.step === 'codes') {
    body = (
      <p className="text-body text-fg-secondary">Hãy lưu các mã khôi phục mới trong hộp thoại.</p>
    );
  } else {
    body = (
      <div className="flex flex-col gap-4">
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {status.enabled && status.recoveryCodesRemaining <= FEW_RECOVERY_CODES ? (
          <Alert tone="warning">
            {status.recoveryCodesRemaining === 0
              ? 'Bạn không còn mã khôi phục nào.'
              : `Bạn chỉ còn ${status.recoveryCodesRemaining} mã khôi phục.`}{' '}
            Hãy bấm “Tạo lại mã khôi phục” và lưu mã mới, để vẫn đăng nhập được khi mất điện thoại.
          </Alert>
        ) : null}
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-border bg-subtle p-3">
            <dt className="text-caption text-fg-muted">Trạng thái</dt>
            <dd className="mt-1 text-body font-semibold text-fg">
              {status.enabled ? 'Đang bật' : 'Chưa bật'}
              {status.requiredByPolicy ? (
                <span className="ml-2 text-caption font-medium text-fg-secondary">
                  (bắt buộc với tài khoản này)
                </span>
              ) : null}
            </dd>
          </div>
          {status.enabled ? (
            <div className="rounded-md border border-border bg-subtle p-3">
              <dt className="text-caption text-fg-muted">Mã khôi phục còn lại</dt>
              <dd className="mt-1 text-body font-semibold text-fg">
                {status.recoveryCodesRemaining}
              </dd>
              <dd className="mt-1 text-caption text-fg-muted">
                Mã chỉ hiện một lần khi tạo, không xem lại được. Nếu làm mất, hãy tạo lại mã khôi
                phục.
              </dd>
            </div>
          ) : null}
          {status.enabled && status.verifiedAt ? (
            <div className="mt-3 rounded-md border border-border bg-subtle p-3 sm:col-span-2">
              <dt className="text-caption text-fg-muted">Bật từ</dt>
              <dd className="mt-1 text-body text-fg">{formatDateTime(status.verifiedAt)}</dd>
            </div>
          ) : null}
        </dl>
        {status.enabled ? (
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => openDialog('regenerate')}>
              Tạo lại mã khôi phục
            </Button>
            <Button variant="outline" onClick={() => openDialog('reset')}>
              Đổi ứng dụng xác thực
            </Button>
            {status.requiredByPolicy ? null : (
              <Button variant="danger" onClick={() => openDialog('disable')}>
                Tắt xác thực hai lớp
              </Button>
            )}
          </div>
        ) : (
          <div>
            <Button onClick={() => openDialog('enable')}>Bật xác thực hai lớp</Button>
          </div>
        )}
      </div>
    );
  }

  const copy = dialog ? DIALOG_COPY[dialog] : null;
  return (
    <SettingsCard
      icon="shield"
      title="Xác thực hai lớp"
      description="Mỗi lần đăng nhập cần thêm mã 6 số từ ứng dụng xác thực, ví dụ Google Authenticator."
    >
      {body}
      {flow.step === 'codes' ? (
        <RecoveryCodesDialog result={flow.result} onDone={() => finishCodes(flow.result)} />
      ) : null}
      <ConfirmDialog
        open={copy !== null}
        title={copy?.title ?? ''}
        description={copy?.description}
        confirmLabel={copy?.confirm ?? ''}
        confirmVariant={copy?.danger ? 'danger' : 'primary'}
        busy={submit.pending}
        onCancel={closeDialog}
        onConfirm={() => void confirmDialog()}
      >
        {error ? <Alert tone="danger">{getAccountErrorMessage(error)}</Alert> : null}
        <PasswordField
          label="Mật khẩu hiện tại"
          name="mfaCurrentPassword"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={passwordError}
        />
        {needsCode ? (
          <TextField
            label="Mã xác thực 6 số"
            name="mfaCode"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            required
            autoFocus
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            error={codeError}
            hint="Lần xác thực hai lớp gần nhất đã quá 10 phút nên cần thêm mã đang hiện trong ứng dụng xác thực. Không còn ứng dụng? Hãy đăng xuất, đăng nhập lại bằng mã khôi phục rồi làm lại."
          />
        ) : null}
      </ConfirmDialog>
    </SettingsCard>
  );
}
