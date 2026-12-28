import { useCallback, useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, PasswordField, SelectField, TextField } from '@/shared/ui';
import { stepUpApi } from '../api/paymentApi';
import type { PayoutAccount } from '../model/payoutContracts';
import { VIETNAM_BANKS } from '../model/vietnamBanks';

export interface PayoutAccountInput {
  bankBin: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  merchantId: string;
  apiKey: string;
  checksumKey: string;
  /** Re-entered to obtain IAM's step-up proof; never sent to Billing. */
  currentPassword: string;
  /** Authenticator code, only when the account has MFA on. */
  code: string;
}

const BANK_OPTIONS = VIETNAM_BANKS.map((bank) => ({
  value: bank.bin,
  label: `${bank.short} — ${bank.name}`,
}));

/**
 * Bank account plus the PayOS keys that pay into it. Keys left blank keep the stored keys of the same
 * Client ID; a new Client ID needs both keys.
 */
export function PayoutAccountForm({
  from,
  keysStored,
  busy,
  error,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  /** Prefill (the open request or the approved account). */
  from: PayoutAccount | null;
  keysStored: boolean;
  busy: boolean;
  error?: string | null;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (input: PayoutAccountInput) => Promise<boolean>;
}) {
  const [values, setValues] = useState({
    bankBin: from?.bankBin ?? '',
    accountNumber: from?.accountNumber ?? '',
    accountHolder: from?.accountHolder ?? '',
    merchantId: from?.merchantId ?? '',
    apiKey: '',
    checksumKey: '',
    currentPassword: '',
    code: '',
  });
  const mfaLoader = useCallback((signal: AbortSignal) => stepUpApi.mfaEnabled(signal), []);
  const mfa = useAsyncResource(mfaLoader);
  // If the status cannot be read, ask for the code anyway; IAM ignores it when MFA is off.
  const askCode = mfa.data ?? mfa.status === 'error';
  const [problems, setProblems] = useState<Partial<Record<keyof typeof values, string>>>({});
  const set = (key: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));
  const sameMerchant = keysStored && values.merchantId.trim() === (from?.merchantId ?? '');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: typeof problems = {};
    if (!values.bankBin) next.bankBin = 'Vui lòng chọn ngân hàng.';
    if (!/^[0-9A-Za-z\s.-]{4,48}$/.test(values.accountNumber.trim()))
      next.accountNumber = 'Số tài khoản chỉ gồm chữ số (4–40 ký tự).';
    if (values.accountHolder.trim().length < 2)
      next.accountHolder = 'Vui lòng nhập tên chủ tài khoản.';
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(values.merchantId.trim()))
      next.merchantId = 'Client ID gồm chữ, số, dấu gạch.';
    if (!sameMerchant && !values.apiKey) next.apiKey = 'Vui lòng nhập API Key cho Client ID mới.';
    if (!sameMerchant && !values.checksumKey)
      next.checksumKey = 'Vui lòng nhập Checksum Key cho Client ID mới.';
    if (!values.currentPassword)
      next.currentPassword = 'Vui lòng nhập mật khẩu đăng nhập để xác nhận.';
    if (mfa.data && !/^\d{6}$/.test(values.code.trim()))
      next.code = 'Vui lòng nhập mã 6 số trong ứng dụng xác thực.';
    setProblems(next);
    if (Object.keys(next).length) return;
    const bank = VIETNAM_BANKS.find((item) => item.bin === values.bankBin);
    const saved = await onSubmit({
      ...values,
      bankName: bank?.short ?? values.bankBin,
      accountNumber: values.accountNumber.trim(),
      accountHolder: values.accountHolder.trim(),
      merchantId: values.merchantId.trim(),
      code: values.code.trim(),
    });
    if (!saved)
      setValues((current) => ({
        ...current,
        apiKey: '',
        checksumKey: '',
        currentPassword: '',
        code: '',
      }));
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <section aria-labelledby="payout-bank" className="flex flex-col gap-3">
        <div>
          <h3 id="payout-bank" className="text-sm font-semibold! text-fg">
            Tài khoản ngân hàng nhận tiền
          </h3>
          <p className="text-[13px] text-fg-secondary">
            Phải đúng tài khoản ngân hàng đã liên kết với PayOS. BizConnect sẽ đối chiếu với PayOS.
          </p>
        </div>
        <SelectField
          label="Ngân hàng"
          required
          placeholder="Chọn ngân hàng"
          options={BANK_OPTIONS}
          value={values.bankBin}
          onChange={set('bankBin')}
          error={problems.bankBin}
          disabled={busy}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Số tài khoản"
            required
            inputMode="numeric"
            autoComplete="off"
            maxLength={48}
            value={values.accountNumber}
            onChange={set('accountNumber')}
            error={problems.accountNumber}
            disabled={busy}
          />
          <TextField
            label="Tên chủ tài khoản"
            required
            autoComplete="off"
            maxLength={200}
            hint="Ghi như trên ngân hàng, ví dụ HIEP HOI DOANH NGHIEP ..."
            value={values.accountHolder}
            onChange={set('accountHolder')}
            error={problems.accountHolder}
            disabled={busy}
          />
        </div>
      </section>
      <section aria-labelledby="payout-keys" className="flex flex-col gap-3">
        <div>
          <h3 id="payout-keys" className="text-sm font-semibold! text-fg">
            Khóa kết nối PayOS
          </h3>
          <p className="text-[13px] text-fg-secondary">
            {sameMerchant
              ? 'Để trống hai khóa để dùng lại khóa đã lưu của Client ID này.'
              : 'Khóa được mã hóa và không hiển thị lại.'}
          </p>
        </div>
        <TextField
          label="Client ID"
          required
          autoComplete="off"
          maxLength={100}
          value={values.merchantId}
          onChange={set('merchantId')}
          error={problems.merchantId}
          disabled={busy}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <PasswordField
            label="API Key"
            required={!sameMerchant}
            autoComplete="new-password"
            maxLength={256}
            value={values.apiKey}
            onChange={set('apiKey')}
            error={problems.apiKey}
            disabled={busy}
          />
          <PasswordField
            label="Checksum Key"
            required={!sameMerchant}
            autoComplete="new-password"
            maxLength={256}
            value={values.checksumKey}
            onChange={set('checksumKey')}
            error={problems.checksumKey}
            disabled={busy}
          />
        </div>
      </section>
      <section
        aria-labelledby="payout-identity"
        className="flex flex-col gap-3 rounded-[12px] border border-border bg-subtle p-4"
      >
        <div>
          <h3 id="payout-identity" className="text-sm font-semibold! text-fg">
            Xác nhận danh tính
          </h3>
          <p className="text-[13px] text-fg-secondary">
            Đổi nơi nhận tiền là thao tác nhạy cảm. Nhập lại mật khẩu đăng nhập
            {askCode ? ' và mã xác thực hai lớp' : ''} của bạn.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <PasswordField
            label="Mật khẩu đăng nhập"
            required
            autoComplete="current-password"
            maxLength={128}
            value={values.currentPassword}
            onChange={set('currentPassword')}
            error={problems.currentPassword}
            disabled={busy}
          />
          {askCode ? (
            <TextField
              label="Mã xác thực hai lớp"
              required={!!mfa.data}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              hint={mfa.data ? undefined : 'Bỏ trống nếu bạn chưa bật xác thực hai lớp.'}
              value={values.code}
              onChange={set('code')}
              error={problems.code}
              disabled={busy}
            />
          ) : null}
        </div>
      </section>
      <div className="management-form-actions">
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
