import { useState } from 'react';
import { Button, ConfirmDialog, TextField } from '@/shared/ui';
import { hasControlCharacters } from '@/shared/validation/controlCharacters';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Gives an association administrator (or business owner) account to a new person: IAM sets the new email and
 * name, sends a temporary password there, removes MFA and ends every session. What the account administers
 * stays bound to it, so the association keeps an administrator.
 */
export function AccountHandover({
  email,
  disabled,
  pendingVerification = false,
  busy,
  onConfirm,
  open: openProp,
  onOpenChange,
}: {
  email: string;
  disabled: boolean;
  pendingVerification?: boolean;
  busy: boolean;
  onConfirm: (input: { email: string; displayName: string; reason: string }) => Promise<boolean>;
  /** Opened from elsewhere (an action menu): no trigger button is rendered. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const [form, setForm] = useState({ email: '', displayName: '', reason: '' });
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : ownOpen;
  const setOpen = (next: boolean) => {
    if (!next) setForm({ email: '', displayName: '', reason: '' });
    if (controlled) onOpenChange?.(next);
    else setOwnOpen(next);
  };
  const valid =
    EMAIL.test(form.email.trim()) &&
    (pendingVerification || form.email.trim().toLowerCase() !== email.toLowerCase()) &&
    !!form.displayName.trim() &&
    form.displayName.trim().length <= 150 &&
    !!form.reason.trim() &&
    form.reason.length <= 500 &&
    !hasControlCharacters(form.reason);
  return (
    <>
      {controlled ? null : (
        <Button
          variant="outline"
          disabled={disabled}
          onClick={() => {
            setForm({ email: '', displayName: '', reason: '' });
            setOpen(true);
          }}
        >
          Bàn giao cho người khác
        </Button>
      )}
      <ConfirmDialog
        open={open}
        title="Bàn giao tài khoản"
        description={`Tài khoản ${email} sẽ chuyển sang người mới: đổi email và tên, gửi mật khẩu tạm tới email mới, gỡ xác thực hai lớp và kết thúc mọi phiên. Người nhận phải xác minh email mới và đổi mật khẩu trước khi sử dụng. Hiệp hội hoặc doanh nghiệp mà tài khoản quản trị vẫn giữ nguyên.`}
        confirmLabel="Bàn giao"
        confirmVariant="danger"
        confirmDisabled={disabled || busy || !valid}
        busy={busy}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          void onConfirm({
            email: form.email.trim(),
            displayName: form.displayName.trim(),
            reason: form.reason.trim(),
          }).then((ok) => {
            if (ok) setOpen(false);
          });
        }}
      >
        <TextField
          label="Email người nhận"
          type="email"
          required
          maxLength={320}
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
        />
        <TextField
          label="Tên người nhận"
          required
          maxLength={150}
          value={form.displayName}
          onChange={(event) => setForm({ ...form, displayName: event.target.value })}
        />
        <TextField
          label="Lý do bàn giao tài khoản"
          required
          maxLength={500}
          value={form.reason}
          onChange={(event) => setForm({ ...form, reason: event.target.value })}
          hint="Ví dụ: Người quản trị cũ đã nghỉ việc."
        />
      </ConfirmDialog>
    </>
  );
}
