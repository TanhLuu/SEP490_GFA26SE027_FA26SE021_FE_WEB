import { ManagementWorkspace, ManagementSection } from '@/shared/ui/ManagementWorkspace';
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
      className="sa-template-workspace"
      category="Nội dung email"
      icon="mail"
      header={
        <>
          <PageHeader
            title="Mẫu email thông báo"
            description="Chọn mẫu để xem nội dung và quản lý phiên bản gửi email."
            meta={<TemplateHelpTooltip />}
          />
        </>
      }
      feedback={
        <>
          <ResourceStatus {...resource} errorMessage={notificationError} />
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
      <section className="sa-template-directory" aria-labelledby="email-template-list-heading">
        <div className="sa-record-heading">
          <h2 id="email-template-list-heading">Danh sách mẫu</h2>
          <span className="text-caption text-fg-secondary">
            {resource.data ? `${items.length} mẫu email` : 'Đang tải…'}
          </span>
        </div>
        <ul className="sa-template-list">
          {items.map((t) => {
            const activeVersion = t.versions.find((v) => v.isActive);
            return (
              <li key={t.notificationTemplateId} className="sa-template-row">
                <div className="sa-template-identity">
                  <span className="sa-record-icon" aria-hidden="true">
                    <Icon name="mail" className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-body font-semibold text-fg">{t.name}</h3>
                    <span className="sa-template-code font-mono text-xs text-fg-secondary">
                      {t.code}
                    </span>
                  </div>
                </div>
                <div className="sa-template-state">
                  <StatusBadge
                    label={t.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm dừng'}
                    tone={t.status === 'ACTIVE' ? 'success' : 'neutral'}
                  />
                  <p className="text-xs text-fg-muted">
                    Phiên bản đang chạy:{' '}
                    {activeVersion ? `v${activeVersion.versionNo}` : 'Chưa kích hoạt'} · Tổng số:{' '}
                    {t.versions.length} phiên bản
                  </p>
                </div>

                <div className="sa-template-open">
                  <Link
                    className="sa-secondary-link"
                    to={`/admin/notifications/templates/${t.notificationTemplateId}`}
                  >
                    <span>Chi tiết</span>
                    <Icon name="arrowRight" className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </ManagementWorkspace>
  );
}

function TemplateHelpTooltip() {
  return (
    <span className="group relative inline-flex shrink-0">
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        aria-label="Hướng dẫn quản lý mẫu email"
        aria-describedby="template-help-tooltip"
      >
        <Icon name="help" className="h-5 w-5" />
      </button>
      <span
        id="template-help-tooltip"
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-50 mt-2 w-80 rounded-xl border border-border bg-surface p-4 text-left text-sm font-normal leading-relaxed text-fg-secondary opacity-0 shadow-overlay transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 sm:left-1/2 sm:-translate-x-1/2"
      >
        Mở một mẫu để xem các phiên bản, nội dung và biến thay thế được hỗ trợ. Phiên bản đang hoạt
        động được dùng khi gửi email.
      </span>
    </span>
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
      className="sa-template-detail"
      category="Chi tiết mẫu email"
      icon="mail"
      back={
        <>
          <Link
            className="inline-flex items-center gap-1.5 font-medium text-fg-secondary hover:text-primary transition-colors"
            to="/admin/notifications/templates"
          >
            <Icon name="arrowLeft" className="h-4 w-4" />
            <span>Danh sách mẫu email</span>
          </Link>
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
          <Panel title="Thông tin mẫu">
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
          <div className="sa-template-editor management-editor-columns">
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
                <details
                  key={v.templateVersionId}
                  className="sa-template-version"
                  open={v.isActive}
                >
                  <summary>
                    <span>Phiên bản {v.versionNo}</span>
                    <StatusBadge
                      label={v.isActive ? 'Đang sử dụng' : 'Chưa sử dụng'}
                      tone={v.isActive ? 'success' : 'neutral'}
                    />
                    <Icon name="arrowRight" className="h-4 w-4" />
                  </summary>
                  <div className="sa-template-version-body">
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
                  </div>
                </details>
              ))}
              {!t.versions.length ? <Alert>Chưa có phiên bản email cho mẫu này.</Alert> : null}
            </ManagementSection>
          </div>
        </div>
      ) : null}
    </ManagementWorkspace>
  );
}
