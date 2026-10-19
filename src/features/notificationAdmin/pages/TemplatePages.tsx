import {
  ManagementWorkspace,
  ManagementGuide,
  ManagementSection,
} from '@/shared/ui/ManagementWorkspace';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { apiRequest } from '@/core/api';
import { Alert, Button, EmptyBlock, Icon, PageHeader, StatusBadge } from '@/shared/ui';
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
  templateFields,
  validateTemplate,
  notificationError,
  type EmailTemplate,
} from '../model/notificationContracts';

const base = `${NOTIFICATION_ADMIN}/email-templates`;

export function TemplateListPage() {
  const resource = useManagedResource((signal) =>
    apiRequest<EmailTemplate[]>(base, { authenticated: true, signal }),
  );
  const items = resource.data ?? [];

  return (
    <ManagementWorkspace
      category="Nội dung email"
      icon="mail"
      header={
        <>
          <PageHeader
            title="Mẫu email thông báo"
            description="Quản trị các mẫu email gửi tự động của hệ thống BizConnect, bao gồm các phiên bản nội dung và biến thay thế (placeholders)."
          />
        </>
      }
      feedback={
        <>
          <ResourceStatus {...resource} errorMessage={notificationError} />
        </>
      }
      aside={
        <>
          <ManagementGuide title="Quản lý nội dung gửi">
            Mở một mẫu để xem các phiên bản, nội dung và biến thay thế được hỗ trợ. Phiên bản đang
            hoạt động được dùng khi gửi email.
          </ManagementGuide>
        </>
      }
    >
      {resource.data && items.length === 0 ? (
        <EmptyBlock
          icon="mail"
          title="Chưa có mẫu email nào"
          description="Chưa có mẫu email hệ thống nào được trả về từ máy chủ."
        />
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((t) => {
          const activeVersion = t.versions.find((v) => v.isActive);
          return (
            <div
              key={t.notificationTemplateId}
              className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-xs hover:border-primary/40 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-subtle border border-border text-fg font-semibold">
                    {t.code}
                  </span>
                  <StatusBadge
                    label={t.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm dừng'}
                    tone={t.status === 'ACTIVE' ? 'success' : 'neutral'}
                  />
                </div>
                <h3 className="text-base font-bold text-fg mb-1">{t.name}</h3>
                <p className="text-xs text-fg-muted">
                  Phiên bản đang chạy:{' '}
                  {activeVersion ? `v${activeVersion.versionNo}` : 'Chưa kích hoạt'} · Tổng số:{' '}
                  {t.versions.length} phiên bản
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-border flex justify-end">
                <Link
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  to={`/admin/notifications/templates/${t.notificationTemplateId}`}
                >
                  <span>Xem phiên bản & nội dung</span>
                  <Icon name="arrowRight" className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </ManagementWorkspace>
  );
}

export function TemplateDetailPage() {
  const { templateId = '' } = useParams();
  return <TemplateDetail key={templateId} id={templateId} />;
}

function TemplateDetail({ id }: { id: string }) {
  const resource = useManagedResource((signal) =>
    apiRequest<EmailTemplate>(`${base}/${id}`, { authenticated: true, signal }),
  );
  const [seed, setSeed] = useState<{
    subjectTemplate: string | null;
    bodyTemplate: string;
  }>({ subjectTemplate: '', bodyTemplate: '' });
  const [seedKey, setSeedKey] = useState(0);
  const t = resource.data;

  return (
    <ManagementWorkspace
      category="Chi tiết mẫu email"
      icon="mail"
      back={
        <>
          <div className="flex items-center gap-2 text-sm text-fg-muted">
            <Link
              className="inline-flex items-center gap-1.5 font-medium text-fg-secondary hover:text-primary transition-colors"
              to="/admin/notifications/templates"
            >
              <Icon name="arrowLeft" className="h-4 w-4" />
              <span>Danh sách mẫu email</span>
            </Link>
            <span>/</span>
            <span className="text-fg font-medium truncate max-w-md">
              {t?.name ?? 'Chi tiết mẫu email'}
            </span>
          </div>
        </>
      }
      header={
        <>
          <PageHeader
            title={t?.name ?? 'Chi tiết mẫu email'}
            description={
              t ? `Mã mẫu: ${t.code} · Trạng thái: ${t.status}` : 'Đang tải thông tin...'
            }
            meta={
              t ? (
                <StatusBadge
                  label={t.status === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm dừng'}
                  tone={t.status === 'ACTIVE' ? 'success' : 'neutral'}
                />
              ) : undefined
            }
          />
        </>
      }
      feedback={
        <>
          <ResourceStatus {...resource} errorMessage={notificationError} />
        </>
      }
    >
      {t ? (
        <div className="management-content">
          <Panel title={t.name}>
            <Facts
              values={{
                Mã: t.code,
                'Trạng thái': t.status,
                'Placeholder cho phép': t.allowedPlaceholders,
                'Placeholder bắt buộc': t.requiredPlaceholders,
              }}
            />
            <Alert>
              Nội dung phiên bản bất biến. Tạo phiên bản mới để sửa; kích hoạt sẽ thay thế phiên bản
              email hệ thống hiện tại. Nội dung được hiển thị dạng văn bản an toàn.
            </Alert>
          </Panel>
          <div className="management-editor-columns">
            <Panel title="Tạo phiên bản mới">
              <DataForm
                key={seedKey}
                fields={templateFields}
                initial={seed}
                busy={!resource.writable}
                label="Tạo phiên bản"
                validate={(v) => validateTemplate(v, t)}
                onSave={async (v) => {
                  const payload = {
                    subjectTemplate: String(v.subjectTemplate ?? '').trim(),
                    bodyTemplate: String(v.bodyTemplate ?? ''),
                  };
                  return (
                    (
                      await resource.mutate(
                        `${base}/${id}/versions`,
                        { method: 'POST', body: payload },
                        'Đã tạo phiên bản mới, chưa kích hoạt.',
                      )
                    ).status === 'success'
                  );
                }}
              />
            </Panel>
            <ManagementSection title="Lịch sử phiên bản">
              {t.versions.map((v) => (
                <Panel key={v.templateVersionId} title={`Phiên bản ${v.versionNo}`}>
                  <Facts
                    values={{
                      'Version ID': v.templateVersionId,
                      'Đang hoạt động': v.isActive,
                      'Tạo lúc': v.createdAt,
                      'Kích hoạt lúc': v.activatedAt,
                      'Tiêu đề': v.subjectTemplate,
                    }}
                  />
                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800">
                    {v.bodyTemplate}
                  </pre>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      variant="outline"
                      disabled={!resource.writable}
                      onClick={() => {
                        setSeed({
                          subjectTemplate: v.subjectTemplate,
                          bodyTemplate: v.bodyTemplate,
                        });
                        setSeedKey((k) => k + 1);
                      }}
                    >
                      Dùng nội dung cho phiên bản mới
                    </Button>
                    {!v.isActive && t.status === 'ACTIVE' ? (
                      <ConfirmOperation
                        title={`Kích hoạt phiên bản ${v.versionNo}`}
                        busy={resource.busy}
                        disabled={!resource.writable}
                        description="Thay thế phiên bản email hệ thống đang hoạt động."
                        onConfirm={async () =>
                          (
                            await resource.mutate(
                              `${base}/${id}/versions/${v.templateVersionId}/activate`,
                              {
                                method: 'POST',
                                body: {
                                  expectedActiveVersionId:
                                    t.versions.find((version) => version.isActive)
                                      ?.templateVersionId ?? null,
                                },
                              },
                              'Backend đã kích hoạt phiên bản được chọn.',
                            )
                          ).status === 'success'
                        }
                      />
                    ) : null}
                  </div>
                </Panel>
              ))}
              {!t.versions.length ? <Alert>Chưa có phiên bản email cho mẫu này.</Alert> : null}
            </ManagementSection>
          </div>
        </div>
      ) : null}
    </ManagementWorkspace>
  );
}
