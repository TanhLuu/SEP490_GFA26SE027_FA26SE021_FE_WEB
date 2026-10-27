import { withFormSections } from '@/shared/ui/formSections';
import '../styles/adminEmailConfiguration.css';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState } from 'react';
import { apiRequest } from '@/core/api';
import { Alert, PageHeader } from '@/shared/ui';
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
    <div className="sa-email-configuration">
      <ManagementWorkspace
        category=""
        icon="mail"
        header={
          <>
            <PageHeader
              title="Cấu hình hệ thống Email (SMTP)"
              description="Thiết lập máy chủ gửi email hệ thống cho toàn bộ nền tảng BizConnect, bao gồm email kích hoạt tài khoản, mã xác thực và thông báo."
            />
          </>
        }
        feedback={
          <>
            <ResourceStatus {...resource} errorMessage={notificationError} />
          </>
        }
        summary={
          <>
            {c && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                  <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                    Trạng thái cấu hình
                  </p>
                  <p
                    className={`mt-2 text-xl font-bold ${c.status === 'ACTIVE' ? 'text-emerald-600' : 'text-amber-600'}`}
                  >
                    {c.status === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm dừng'}
                  </p>
                  <span className="text-xs text-fg-muted">
                    {c.isDefault ? 'Cấu hình mặc định' : 'Cấu hình phụ'}
                  </span>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                  <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                    Máy chủ SMTP
                  </p>
                  <p className="mt-2 text-sm font-semibold text-fg truncate">
                    {c.smtpHost}:{c.smtpPort}
                  </p>
                  <span className="text-xs text-fg-muted">{c.securityMode}</span>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                  <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                    Email gửi
                  </p>
                  <p className="mt-2 text-sm font-semibold text-fg truncate">{c.fromEmail}</p>
                  <span className="text-xs text-fg-muted">{c.fromDisplayName || 'BizConnect'}</span>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                  <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                    Mật khẩu SMTP
                  </p>
                  <p
                    className={`mt-2 text-sm font-semibold ${c.credentialConfigured ? 'text-emerald-600' : 'text-amber-600'}`}
                  >
                    {c.credentialConfigured ? '✓ Đã lưu bảo mật' : 'Chưa có mật khẩu'}
                  </p>
                  <span className="text-xs text-fg-muted">Thông tin xác thực đã lưu</span>
                </div>
              </div>
            )}
          </>
        }
        aside={
          <>
            <Alert>
              Kích hoạt cho phép hệ thống sử dụng cấu hình này; không xác nhận kết nối SMTP hay
              email đã đến người nhận. Kiểm tra kết nối chỉ kiểm tra cấu hình đã lưu và kết nối
              SMTP, không gửi email.
            </Alert>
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
                <Alert>Kết quả này không xác nhận email đã đến hộp thư người nhận.</Alert>
              </Panel>
            ) : null}
          </>
        }
      >
        {resource.data ? (
          <>
            <Panel title="Thiết lập máy chủ gửi email">
              <details className="management-saved-details">
                <summary>Thông tin cấu hình đã lưu</summary>
                <div className="mt-3">
                  {c ? (
                    <Facts
                      values={{
                        'Máy chủ SMTP': c.smtpHost,
                        'Cổng kết nối': c.smtpPort,
                        'Bảo mật': c.securityMode,
                        'Xác thực': c.authType,
                        'Tên đăng nhập': c.username,
                        'Đã lưu mật khẩu': c.credentialConfigured ? 'Đã lưu' : 'Chưa lưu',
                        'Email gửi': c.fromEmail,
                        'Tên gửi': c.fromDisplayName,
                        'Reply-to': c.replyToEmail || 'Không có',
                        'Trạng thái': c.status,
                        'Mặc định': c.isDefault ? 'Có' : 'Không',
                        'Phiên bản': c.version,
                        'Cập nhật': c.updatedAt,
                      }}
                    />
                  ) : (
                    <p className="text-sm text-fg-secondary">
                      Nhập cấu hình SMTP trước khi kích hoạt.
                    </p>
                  )}
                </div>
              </details>
              <DataForm
                key={c ? `global-smtp-${c.version}` : 'global-smtp-new'}
                fields={withFormSections(smtpFields, {
                  smtpHost: 'Máy chủ SMTP',
                  authType: 'Thông tin xác thực',
                  fromEmail: 'Danh tính người gửi',
                })}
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
                        fromEmail:
                          typeof v.fromEmail === 'string' ? v.fromEmail.trim() : v.fromEmail,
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
              <Panel title="Quản lý cấu hình">
                <p className="text-body text-fg-secondary">
                  Các thao tác dưới đây áp dụng cho cấu hình đã lưu.
                </p>
                <div className="sa-email-configuration-actions">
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
                      if (result.status === 'success')
                        setValidation(result.value as ValidationResult);
                      return result.status === 'success';
                    }}
                  />
                </div>
              </Panel>
            ) : null}
            {formDirty ? (
              <p className="text-caption text-fg-muted" role="status">
                Lưu cấu hình trước khi kiểm tra kết nối.
              </p>
            ) : null}
          </>
        ) : null}
      </ManagementWorkspace>
    </div>
  );
}
