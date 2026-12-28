import { withFormSections } from '@/shared/ui/formSections';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState, type ReactNode } from 'react';
import { notificationAdminApi } from '../api/notificationAdminApi';
import { PageHeader, StatusBadge } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { DataForm, ResourceStatus, ConfirmOperation } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  smtpFields,
  notificationError,
  type ConfigurationState,
  type ValidationResult,
} from '../model/notificationContracts';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

/** One fact of the saved configuration in the status strip. */
function Fact({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="min-w-0 border-0! py-0!">
      <dt className="mb-0.5! text-[12.5px] text-fg-secondary">{label}</dt>
      <dd className="text-sm font-semibold break-words text-fg">{value}</dd>
      {hint ? <dd className="text-xs break-words text-fg-muted">{hint}</dd> : null}
    </div>
  );
}

export function EmailConfigurationPage() {
  useBodyClass('sa-email-configuration-open');
  const resource = useManagedResource((signal) =>
    notificationAdminApi.emailConfiguration<ConfigurationState>(signal),
  );
  const [validation, setValidation] = useState<ValidationResult>();
  const [formDirty, setFormDirty] = useState(false);
  const c = resource.data?.configuration;

  return (
    <ManagementWorkspace
      className="sa-email-configuration"
      category="Kênh gửi email"
      icon="mail"
      header={
        <PageHeader
          title="Cấu hình email (SMTP)"
          description="Máy chủ gửi email kích hoạt tài khoản, mã xác thực và thông báo."
        />
      }
      feedback={
        <ResourceStatus
          {...resource}
          notice={null}
          showReload={Boolean(resource.error)}
          errorMessage={notificationError}
        />
      }
    >
      {c ? (
        <section
          aria-label="Cấu hình đang lưu"
          className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-[14px] border border-border bg-surface px-5 py-4"
        >
          <dl className="grid w-full min-w-0 grid-cols-1 gap-x-8 gap-y-3 min-[420px]:grid-cols-2 lg:w-auto lg:flex-1 lg:grid-cols-4">
            <Fact
              label="Trạng thái"
              value={
                <StatusBadge
                  label={c.status === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm dừng'}
                  tone={c.status === 'ACTIVE' ? 'success' : 'warning'}
                />
              }
              hint={c.isDefault ? 'Cấu hình mặc định' : 'Cấu hình phụ'}
            />
            <Fact label="Máy chủ" value={`${c.smtpHost}:${c.smtpPort}`} hint={c.securityMode} />
            <Fact label="Người gửi" value={c.fromDisplayName || 'BizConnect'} hint={c.fromEmail} />
            <Fact
              label="Mật khẩu SMTP"
              value={c.credentialConfigured ? 'Đã lưu' : 'Chưa có'}
              hint={`Cập nhật ${formatDateTime(c.updatedAt) ?? '—'}`}
            />
          </dl>
          <div className="flex flex-wrap items-center gap-2">
            <ConfirmOperation
              title="Kiểm tra kết nối"
              disabled={!resource.writable || formDirty}
              busy={resource.busy}
              description="Kiểm tra cấu hình SMTP đã lưu và kết nối tới máy chủ; không gửi email."
              onConfirm={async () => {
                if (formDirty) return false;
                setValidation(undefined);
                const result = await resource.mutate(
                  (context) => notificationAdminApi.testEmailConfiguration(context),
                  'Đã kiểm tra kết nối.',
                );
                if (result.status === 'success') setValidation(result.value as ValidationResult);
                return result.status === 'success';
              }}
            />
            <ConfirmOperation
              title={c.status === 'ACTIVE' ? 'Vô hiệu hóa' : 'Kích hoạt'}
              variant={c.status === 'ACTIVE' ? 'outline' : 'primary'}
              disabled={!resource.writable}
              busy={resource.busy}
              description={
                c.status === 'ACTIVE'
                  ? 'Hệ thống sẽ ngừng gửi email bằng cấu hình này.'
                  : 'Hệ thống sẽ dùng cấu hình này để gửi email. Kích hoạt không xác nhận email đã đến người nhận.'
              }
              onConfirm={async () => {
                setValidation(undefined);
                return (
                  (
                    await resource.mutate(
                      (context) =>
                        notificationAdminApi.setEmailConfigurationActive(
                          c.status !== 'ACTIVE',
                          c.version,
                          context,
                        ),
                      'Đã cập nhật trạng thái cấu hình.',
                    )
                  ).status === 'success'
                );
              }}
            />
          </div>
          <p className="w-full text-[13px] empty:hidden" role="status">
            {formDirty ? (
              <span className="text-fg-secondary">Lưu thay đổi trước khi kiểm tra kết nối.</span>
            ) : validation ? (
              <span
                className={validation.connectionVerified ? 'text-success' : 'text-warning'}
                title="Kết quả này không xác nhận email đã đến hộp thư người nhận."
              >
                {validation.connectionVerified
                  ? '✓ Kết nối SMTP thành công'
                  : validation.configurationValid
                    ? 'Cấu hình hợp lệ nhưng chưa kết nối được máy chủ SMTP'
                    : 'Cấu hình SMTP chưa hợp lệ'}{' '}
                <span className="text-fg-muted">
                  ({validation.status}
                  {validation.errors.length ? ` · ${validation.errors.join(', ')}` : ''})
                </span>
              </span>
            ) : resource.notice ? (
              <span className="text-success">{resource.notice}</span>
            ) : null}
          </p>
        </section>
      ) : null}

      {resource.data ? (
        <section
          aria-labelledby="smtp-form-heading"
          className="rounded-[14px] border border-border bg-surface px-6 py-5"
        >
          <h2 id="smtp-form-heading" className="mb-3 text-base font-semibold text-fg">
            {c ? 'Sửa cấu hình SMTP' : 'Thiết lập máy chủ gửi email'}
          </h2>
          {!c ? (
            <p className="mb-3 text-sm text-fg-secondary">
              Nhập cấu hình SMTP, lưu, rồi kích hoạt để hệ thống bắt đầu gửi email.
            </p>
          ) : null}
          <DataForm
            key={c ? `global-smtp-${c.version}` : 'global-smtp-new'}
            fields={withFormSections(smtpFields, {
              smtpHost: 'Máy chủ SMTP',
              authType: 'Thông tin xác thực',
              fromEmail: 'Người gửi',
            })}
            fieldLayout="columns"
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
                  return 'Vui lòng nhập username cho cấu hình xác thực.';
                }
                const hasPassword = typeof v.credential === 'string' && v.credential.length > 0;
                const isConfigured = !!c?.credentialConfigured;
                if (!isConfigured && !hasPassword) {
                  return 'Vui lòng nhập mật khẩu / App Password cho cấu hình mới.';
                }
              }
              return undefined;
            }}
            onSave={async (v) => {
              setValidation(undefined);
              const outcome = await resource.mutate(
                (context) =>
                  notificationAdminApi.saveEmailConfiguration(
                    {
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
                    context,
                  ),
                'Đã lưu cấu hình email.',
              );
              return outcome.status === 'success';
            }}
          />
        </section>
      ) : null}
    </ManagementWorkspace>
  );
}
