import { ManagementWorkspace, ManagementSection } from '@/shared/ui/ManagementWorkspace';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { notificationAdminApi } from '../api/notificationAdminApi';
import { Alert, Button, EmptyBlock, Icon, PageHeader, StatusBadge } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { LIST_TD, LIST_TH, ListPanel, LIST_SCROLL } from '@/shared/ui/ListToolbar';
import {
  DataForm,
  Facts,
  Panel,
  ResourceStatus,
  ConfirmOperation,
} from '@/shared/ui/ManagementControls';
import {
  templateFields,
  validateTemplate,
  notificationError,
  type EmailTemplate,
} from '../model/notificationContracts';

export function TemplateListPage() {
  const resource = useManagedResource((signal) =>
    notificationAdminApi.templates<EmailTemplate[]>(signal),
  );
  const items = resource.data ?? [];

  return (
    <ManagementWorkspace
      className="sa-template-workspace"
      category="Nội dung email"
      icon="mail"
      header={
        <PageHeader
          title="Mẫu email"
          meta={<TemplateHelpTooltip />}
          description="Nội dung và phiên bản của email hệ thống gửi cho người dùng."
        />
      }
      feedback={
        <ResourceStatus
          {...resource}
          showReload={Boolean(resource.error)}
          errorMessage={notificationError}
        />
      }
    >
      {resource.data && items.length === 0 ? (
        <EmptyBlock
          icon="mail"
          title="Chưa có mẫu email nào"
          description="Máy chủ chưa trả về mẫu email hệ thống nào."
        />
      ) : resource.data ? (
        <ListPanel label="Danh sách mẫu email">
          <div className={LIST_SCROLL}>
            <table className="w-full min-w-[720px] border-collapse text-left">
              <caption className="sr-only">Danh sách mẫu email</caption>
              <thead>
                <tr>
                  <th scope="col" className={LIST_TH}>
                    Mẫu email
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Trạng thái
                  </th>
                  <th scope="col" className={LIST_TH}>
                    Phiên bản đang chạy
                  </th>
                  <th scope="col" className={`${LIST_TH} w-14`}>
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((t) => {
                  const activeVersion = t.versions.find((v) => v.isActive);
                  const to = `/admin/notifications/templates/${t.notificationTemplateId}`;
                  return (
                    <tr key={t.notificationTemplateId} className="hover:bg-subtle/60">
                      <td className={LIST_TD}>
                        <Link to={to} className="font-semibold text-fg hover:text-primary">
                          {t.name}
                        </Link>
                        <span className="block font-mono text-xs text-fg-secondary">{t.code}</span>
                      </td>
                      <td className={LIST_TD}>
                        <StatusBadge
                          label={t.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm dừng'}
                          tone={t.status === 'ACTIVE' ? 'success' : 'neutral'}
                        />
                      </td>
                      <td className={`${LIST_TD} text-fg-secondary`}>
                        {activeVersion ? `v${activeVersion.versionNo}` : 'Chưa kích hoạt'}
                        <span className="text-fg-muted"> · {t.versions.length} phiên bản</span>
                      </td>
                      <td className={`${LIST_TD} py-1.5 text-right`}>
                        <Link
                          to={to}
                          aria-label={`Xem chi tiết ${t.name}`}
                          title="Xem chi tiết"
                          className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                        >
                          <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="px-4 py-3 text-[13.5px] text-fg-secondary">{items.length} mẫu email</p>
        </ListPanel>
      ) : null}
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
    notificationAdminApi.template<EmailTemplate>(id, signal),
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
                        (context) =>
                          notificationAdminApi.createTemplateVersion(id, payload, context),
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
                                (context) =>
                                  notificationAdminApi.activateTemplateVersion(
                                    id,
                                    v.templateVersionId,
                                    t.versions.find((version) => version.isActive)
                                      ?.templateVersionId ?? null,
                                    context,
                                  ),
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
