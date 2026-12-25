import { useState, type FormEvent } from 'react';
import {
  accessRoleLabel,
  useAuth,
  useAuthSession,
  type AccessContext,
  type AuthAccount,
} from '@/core/auth';
import { useTenantDisplayName } from '@/features/tenant';
import { normalizeError, type AppError } from '@/core/errors';
import { hasErrors, validateDisplayName, type FieldErrors } from '@/features/auth';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PageLoader, TextField } from '@/shared/ui';
import { UnsavedChangesGuard } from '@/shared/ui/UnsavedChangesGuard';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { normalizePhone, PHONE_INPUT_MAX_LENGTH, validatePhone } from '@/shared/validation/phone';
import { accountApi } from '../api/accountApi';
import { SettingsCard } from '../components/SettingsCard';
import { getAccountErrorMessage } from '../model/accountErrorMessages';

type ProfileField = 'displayName' | 'phone';

/** The email is the sign-in name, so only the people who manage the account can move it. */
function emailNote(access: AccessContext): string {
  const fixed = 'Email này dùng để đăng nhập nên bạn không tự đổi được.';
  const role = access.status === 'unresolved' ? null : access.role;
  if (role === 'SUPER_ADMIN') return fixed;
  const contact = role === 'CUSTOM' ? 'quản trị hiệp hội' : 'quản trị nền tảng';
  return `${fixed} Cần đổi, hãy liên hệ ${contact}.`;
}

function DetailRow({ label, value, note }: { label: string; value: string | null; note?: string }) {
  return (
    <div className="management-account-detail grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-body text-fg-secondary">{label}</dt>
      <dd className="break-words text-body font-medium text-fg">
        {value ?? <span className="font-normal text-fg-muted">Chưa cập nhật</span>}
        {note ? <span className="block text-caption font-normal text-fg-muted">{note}</span> : null}
      </dd>
    </div>
  );
}

interface ProfileFormProps {
  account: AuthAccount;
  emailHint: string;
  onSaved: () => void;
  onCancel: () => void;
}

function ProfileForm({ account, emailHint, onSaved, onCancel }: ProfileFormProps) {
  const session = useAuthSession();
  const [displayName, setDisplayName] = useState(account.displayName);
  const [phone, setPhone] = useState(account.phone ?? '');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<ProfileField>>({});
  const [error, setError] = useState<AppError | null>(null);
  const save = useSubmitAction((signal, name: string, phoneValue: string | null) =>
    accountApi.updateProfile({ displayName: name, phone: phoneValue }, signal),
  );
  const dirty =
    displayName.trim() !== account.displayName || normalizePhone(phone) !== (account.phone ?? '');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: FieldErrors<ProfileField> = {
      displayName: validateDisplayName(displayName),
      phone: validatePhone(phone),
    };
    setFieldErrors(errors);
    if (hasErrors(errors)) return;
    setError(null);
    const result = await save.run(displayName.trim(), normalizePhone(phone) || null);
    if (result.status === 'success') {
      session.updateAccount(result.value);
      onSaved();
    }
    if (result.status === 'error') {
      const appError = normalizeError(result.error);
      if (appError.code === 'INVALID_DISPLAY_NAME') {
        setFieldErrors({ displayName: getAccountErrorMessage(appError) });
      } else if (appError.code === 'INVALID_PHONE') {
        setFieldErrors({ phone: getAccountErrorMessage(appError) });
      } else {
        setError(appError);
      }
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <UnsavedChangesGuard
        dirty={dirty}
        description="Bạn đang sửa thông tin cá nhân nhưng chưa lưu."
      />
      {error ? <Alert tone="danger">{getAccountErrorMessage(error)}</Alert> : null}
      <TextField
        label="Họ và tên"
        name="displayName"
        autoComplete="name"
        required
        maxLength={150}
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        error={fieldErrors.displayName}
      />
      <TextField
        label="Số điện thoại cá nhân"
        name="phone"
        type="tel"
        autoComplete="tel"
        maxLength={PHONE_INPUT_MAX_LENGTH}
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        error={fieldErrors.phone}
        hint="Không bắt buộc. Để trống để xóa số điện thoại."
      />
      <p className="text-caption text-fg-muted">{emailHint}</p>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" disabled={save.pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={save.pending}>
          Lưu thay đổi
        </Button>
      </div>
    </form>
  );
}

/** `/account`: personal information from IAM, editable display name and phone. */
export function ProfilePage() {
  const { account, accessContext } = useAuth();
  const roleLabel = accessRoleLabel(accessContext);
  const tenantName = useTenantDisplayName();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!account) return <PageLoader />;
  const verifiedAt = formatDateTime(account.emailVerifiedAt);
  const emailHint = emailNote(accessContext);

  return (
    <>
      <SettingsCard
        icon="user"
        title="Thông tin cá nhân"
        action={
          editing ? null : (
            <Button
              variant="outline"
              onClick={() => {
                setSaved(false);
                setEditing(true);
              }}
            >
              Chỉnh sửa
            </Button>
          )
        }
      >
        {saved && !editing ? <Alert tone="success">Đã cập nhật thông tin cá nhân.</Alert> : null}
        {editing ? (
          <ProfileForm
            account={account}
            emailHint={emailHint}
            onSaved={() => {
              setSaved(true);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <dl className="divide-y divide-border">
            <DetailRow label="Họ và tên" value={account.displayName} />
            <DetailRow label="Email" value={account.email} note={emailHint} />
            <DetailRow label="Số điện thoại cá nhân" value={account.phone} />
            {roleLabel ? (
              <DetailRow
                label="Vai trò"
                value={tenantName ? `${roleLabel} · ${tenantName}` : roleLabel}
              />
            ) : null}
            <DetailRow
              label="Xác thực email"
              value={verifiedAt ? `Đã xác thực · ${verifiedAt}` : 'Chưa xác thực'}
            />
            <DetailRow label="Ngày tạo" value={formatDateTime(account.createdAt)} />
          </dl>
        )}
      </SettingsCard>
    </>
  );
}
