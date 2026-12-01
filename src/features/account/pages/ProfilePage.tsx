import { useState, type FormEvent } from 'react';
import { accessRoleLabel, useAuth, useAuthSession, type AuthAccount } from '@/core/auth';
import { useTenantDisplayName } from '@/features/tenant';
import { normalizeError, type AppError } from '@/core/errors';
import { hasErrors, validateDisplayName, validatePhone, type FieldErrors } from '@/features/auth';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PageLoader, TextField } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { accountApi } from '../api/accountApi';
import { SettingsCard } from '../components/SettingsCard';
import { getAccountErrorMessage } from '../model/accountErrorMessages';

type ProfileField = 'displayName' | 'phone';

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="management-account-detail grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-body text-fg-secondary">{label}</dt>
      <dd className="break-words text-body font-medium text-fg">
        {value ?? <span className="font-normal text-fg-muted">Chưa cập nhật</span>}
      </dd>
    </div>
  );
}

interface ProfileFormProps {
  account: AuthAccount;
  onSaved: () => void;
  onCancel: () => void;
}

function ProfileForm({ account, onSaved, onCancel }: ProfileFormProps) {
  const session = useAuthSession();
  const [displayName, setDisplayName] = useState(account.displayName);
  const [phone, setPhone] = useState(account.phone ?? '');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<ProfileField>>({});
  const [error, setError] = useState<AppError | null>(null);
  const save = useSubmitAction((signal, name: string, phoneValue: string | null) =>
    accountApi.updateProfile({ displayName: name, phone: phoneValue }, signal),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: FieldErrors<ProfileField> = {
      displayName: validateDisplayName(displayName),
      phone: validatePhone(phone),
    };
    setFieldErrors(errors);
    if (hasErrors(errors)) return;
    setError(null);
    const trimmedPhone = phone.trim();
    const result = await save.run(displayName.trim(), trimmedPhone ? trimmedPhone : null);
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
        maxLength={10}
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        error={fieldErrors.phone}
        hint="Không bắt buộc. Để trống để xóa số điện thoại."
      />
      <p className="text-caption text-fg-muted">Email đăng nhập không thể thay đổi tại đây.</p>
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
            onSaved={() => {
              setSaved(true);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <dl className="divide-y divide-border">
            <DetailRow label="Họ và tên" value={account.displayName} />
            <DetailRow label="Email" value={account.email} />
            <DetailRow label="Số điện thoại cá nhân" value={account.phone} />
            {roleLabel ? (
              <DetailRow
                label="Vai trò"
                value={tenantName ? `${roleLabel} · ${tenantName}` : roleLabel}
              />
            ) : null}
            <DetailRow label="Xác thực email" value={formatDateTime(account.emailVerifiedAt)} />
            <DetailRow label="Ngày tạo" value={formatDateTime(account.createdAt)} />
          </dl>
        )}
      </SettingsCard>
    </>
  );
}
