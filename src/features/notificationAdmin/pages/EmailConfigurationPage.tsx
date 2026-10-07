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
  type Provider,
  type ValidationResult,
} from '../model/notificationContracts';
const base = `${NOTIFICATION_ADMIN}/email-configuration`;
export function EmailConfigurationPage() {
  const resource = useManagedResource(async (signal) => {
    const [state, providers] = await Promise.all([
      apiRequest<ConfigurationState>(base, { authenticated: true, signal }),
      apiRequest<Provider[]>(`${base}/providers`, { authenticated: true, signal }),
    ]);
    return { state, providers };
  });
  const [validation, setValidation] = useState<ValidationResult>();
  const c = resource.data?.state.configuration;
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
          <Panel title={c ? 'Cấu hình hiện tại' : 'Chưa cấu hình email'}>
            {c ? (
              <Facts
                values={{
                  Provider: c.providerCode,
                  Host: c.smtpHost,
                  Port: c.smtpPort,
                  'Bảo mật': c.securityMode,
                  'Xác thực': c.authType,
                  Username: c.username,
                  'Đã có credential': c.credentialConfigured,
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
              <p>Chọn provider và nhập cấu hình trước khi kích hoạt.</p>
            )}
            <DataForm
              key={c ? `${c.emailConfigurationId}.${c.version}` : 'new'}
              fields={[
                {
                  key: 'notificationProviderId',
                  label: 'Provider email',
                  required: true,
                  options: Object.fromEntries(
                    resource.data.providers.map((p) => [
                      p.notificationProviderId,
                      `${p.name} (${p.status})`,
                    ]),
                  ),
                },
                ...smtpFields,
              ]}
              initial={
                c
                  ? { ...c }
                  : { smtpPort: 587, securityMode: 'STARTTLS', authType: 'USER_PASSWORD' }
              }
              busy={!resource.writable}
              validate={(v) =>
                v.authType === 'NONE' && (v.username || v.credential || c?.credentialConfigured)
                  ? 'NONE không cho phép username/credential. Backend chưa có thao tác xóa credential đã lưu.'
                  : v.authType !== 'NONE' &&
                      (!v.username || (!v.credential && !c?.credentialConfigured))
                    ? 'Nhập username và credential cho cấu hình xác thực.'
                    : undefined
              }
              onSave={async (v) => {
                setValidation(undefined);
                return (
                  (
                    await resource.mutate(
                      base,
                      { method: 'PUT', body: { ...v, version: c?.version ?? null } },
                      'Đã lưu cấu hình email; chưa xác minh giao thư.',
                    )
                  ).status === 'success'
                );
              }}
            />
          </Panel>
          {c ? (
            <div className="flex flex-wrap gap-3">
              <ConfirmOperation
                title={c.status === 'ACTIVE' ? 'Ngừng cấu hình email' : 'Kích hoạt cấu hình email'}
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
                title="Kiểm tra kết nối SMTP"
                disabled={!resource.writable}
                busy={resource.busy}
                description="Backend kết nối và xác thực SMTP; không xác nhận giao thư đến mailbox."
                onConfirm={async () => {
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
