import { useState } from 'react';
import { apiRequest } from '@/core/api';
import { Alert } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  DataForm,
  Facts,
  Panel,
  ResourceStatus,
  ConfirmOperation,
} from '@/shared/ui/ManagementControls';
import {
  NOTIFICATION_ADMIN,
  smtpFields,
  notificationError,
  type ConfigurationState,
  type ValidationResult,
} from '../model/notificationContracts';
const base = `${NOTIFICATION_ADMIN}/email-configuration`;
export function EmailConfigurationPage() {
  const resource = useManagedResource((signal) =>
    apiRequest<ConfigurationState>(base, { authenticated: true, signal }),
  );
  const [validation, setValidation] = useState<ValidationResult>();
  const [formDirty, setFormDirty] = useState(false);
  const c = resource.data?.configuration;
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Cấu hình email</h1>
      <ResourceStatus {...resource} errorMessage={notificationError} />
      <Alert>
        Cấu hình ACTIVE không chứng minh thư đã đến hộp thư. Kiểm tra kết nối chỉ xác minh SMTP,
        không gửi email tùy ý.
      </Alert>
      {resource.data ? (
        <>
          <Panel title={c ? 'Đã cấu hình' : 'Chưa cấu hình email'}>
            {c ? (
              <Facts
                values={{
                  Host: c.smtpHost,
                  Port: c.smtpPort,
                  'Bảo mật': c.securityMode,
                  'Xác thực': c.authType,
                  Username: c.username,
                  'Đã lưu mật khẩu': c.credentialConfigured,
                  'Email gửi': c.fromEmail,
                  'Tên gửi': c.fromDisplayName,
                  'Reply-to': c.replyToEmail,
                  'Trạng thái': c.status,
                  'Mặc định': c.isDefault,
                  Version: c.version,
                  'Cập nhật': c.updatedAt,
                }}
              />
            ) : (
              <p>Nhập cấu hình SMTP trước khi kích hoạt.</p>
            )}
            <DataForm
              key={c ? `global-smtp-${c.version}` : 'global-smtp-new'}
              fields={smtpFields}
              preservePasswordsOnFailure
              onDirtyChange={setFormDirty}
              initial={
                c
                  ? { ...c, credential: '' }
                  : {
                      smtpPort: 587,
                      securityMode: 'STARTTLS',
                      authType: 'USER_PASSWORD',
                      credential: '',
                    }
              }
              busy={!resource.writable}
              validate={(v) => {
                if (v.authType !== 'NONE') {
                  if (!v.username || !String(v.username).trim()) {
                    return 'Nhập username cho cấu hình xác thực.';
                  }
                  const hasPassword = typeof v.credential === 'string' && v.credential.length > 0;
                  const isConfigured = !!c?.credentialConfigured;
                  if (!isConfigured && !hasPassword) {
                    return 'Nhập mật khẩu / App Password cho cấu hình mới.';
                  }
                }
                return undefined;
              }}
              onSave={async (v) => {
                setValidation(undefined);
                const outcome = await resource.mutate(
                  base,
                  {
                    method: 'PUT',
                    body: {
                      version: c?.version ?? null,
                      smtpHost: typeof v.smtpHost === 'string' ? v.smtpHost.trim() : v.smtpHost,
                      smtpPort: Number(v.smtpPort),
                      securityMode: v.securityMode,
                      authType: v.authType,
                      username:
                        v.authType === 'NONE'
                          ? null
                          : v.username && String(v.username).trim()
                            ? String(v.username).trim()
                            : null,
                      credential:
                        v.authType === 'NONE'
                          ? null
                          : typeof v.credential === 'string' && v.credential.length > 0
                            ? v.credential
                            : null,
                      fromEmail: typeof v.fromEmail === 'string' ? v.fromEmail.trim() : v.fromEmail,
                      fromDisplayName:
                        typeof v.fromDisplayName === 'string'
                          ? v.fromDisplayName.trim()
                          : v.fromDisplayName,
                      replyToEmail:
                        typeof v.replyToEmail === 'string' && v.replyToEmail.trim() !== ''
                          ? v.replyToEmail.trim()
                          : null,
                    },
                  },
                  'Đã lưu cấu hình email; chưa xác minh giao thư.',
                );
                return outcome.status === 'success';
              }}
            />
          </Panel>
          {c ? (
            <div className="flex flex-wrap gap-3">
              <ConfirmOperation
                title={c.status === 'ACTIVE' ? 'Vô hiệu hóa' : 'Kích hoạt'}
                disabled={!resource.writable}
                busy={resource.busy}
                onConfirm={async () => {
                  setValidation(undefined);
                  return (
                    (
                      await resource.mutate(
                        `${base}/${c.status === 'ACTIVE' ? 'deactivate' : 'activate'}`,
                        { method: 'POST', body: { version: c.version } },
                        'Backend đã cập nhật trạng thái cấu hình.',
                      )
                    ).status === 'success'
                  );
                }}
              />
              <ConfirmOperation
                title="Kiểm tra kết nối"
                disabled={!resource.writable || formDirty}
                busy={resource.busy}
                description="Kiểm tra cấu hình SMTP đã lưu; không gửi email."
                onConfirm={async () => {
                  if (formDirty) return false;
                  setValidation(undefined);
                  const result = await resource.mutate(
                    `${base}/test`,
                    { method: 'POST' },
                    'Backend đã trả kết quả kiểm tra SMTP.',
                  );
                  if (result.status === 'success') setValidation(result.value as ValidationResult);
                  return result.status === 'success';
                }}
              />
            </div>
          ) : null}
          {formDirty ? (
            <p className="text-caption text-fg-muted" role="status">
              Lưu cấu hình trước khi kiểm tra kết nối.
            </p>
          ) : null}
        </>
      ) : null}
      {validation ? (
        <Panel title="Kết quả kiểm tra SMTP">
          <Facts
            values={{
              'Cấu hình hợp lệ': validation.configurationValid,
              'Kết nối đã xác minh': validation.connectionVerified,
              'Trạng thái': validation.status,
              'Mã kết quả': validation.errors,
            }}
          />
          <Alert>Không có bằng chứng mailbox delivery trong kết quả này.</Alert>
        </Panel>
      ) : null}
    </div>
  );
}
