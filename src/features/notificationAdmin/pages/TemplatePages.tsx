import { TableRow } from '@/shared/ui/TableRow';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { notificationAdminApi } from '../api/notificationAdminApi';
import {
  Button,
  DetailHeader,
  DetailList,
  EmptyBlock,
  Icon,
  PageHeader,
  StatusBadge,
} from '@/shared/ui';
import { FillPageArea, ScrollPanel } from '@/shared/ui/ScrollPanel';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { LIST_TD, LIST_TH, ListPanel, LIST_SCROLL } from '@/shared/ui/ListToolbar';
import { DataForm, ResourceStatus, ConfirmOperation } from '@/shared/ui/ManagementControls';
import {
  templateFields,
  templateName,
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
            <table className="stack-table w-full min-w-[720px] border-collapse text-left">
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
                    <TableRow key={t.notificationTemplateId} href={to}>
                      <td data-label="Mẫu email" className={LIST_TD}>
                        <Link to={to} className="font-semibold text-fg hover:text-primary">
                          {templateName(t)}
                        </Link>
                      </td>
                      <td data-label="Trạng thái" className={LIST_TD}>
                        <StatusBadge
                          label={t.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm dừng'}
                          tone={t.status === 'ACTIVE' ? 'success' : 'neutral'}
                        />
                      </td>
                      <td
                        data-label="Phiên bản đang chạy"
                        className={`${LIST_TD} text-fg-secondary`}
                      >
                        <span>
                          {activeVersion ? `v${activeVersion.versionNo}` : 'Chưa kích hoạt'}
                          <span className="text-fg-muted"> · {t.versions.length} phiên bản</span>
                        </span>
                      </td>
                      <td className={`${LIST_TD} py-1.5 text-right`}>
                        <Link
                          to={to}
                          aria-label={`Xem chi tiết ${templateName(t)}`}
                          title="Xem chi tiết"
                          className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                        >
                          <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                        </Link>
                      </td>
                    </TableRow>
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
  const [openVersion, setOpenVersion] = useState<string | null>(null);
  const t = resource.data;
  const active = t?.versions.find((version) => version.isActive);
  const versions = [...(t?.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo);

  return (
    <ManagementWorkspace
      className="sa-template-detail"
      category="Chi tiết mẫu email"
      icon="mail"
      header={
        <DetailHeader
          back={{ to: '/admin/notifications/templates', label: 'Quay lại danh sách mẫu email' }}
          title={t ? templateName(t) : 'Chi tiết mẫu email'}
          status={
            t ? (
              <StatusBadge
                label={t.status === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm dừng'}
                tone={t.status === 'ACTIVE' ? 'success' : 'neutral'}
              />
            ) : null
          }
          meta={
            t ? (
              <>
                <span>
                  {active ? `Đang dùng phiên bản ${active.versionNo}` : 'Chưa kích hoạt phiên bản'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{t.versions.length} phiên bản</span>
              </>
            ) : (
              'Đang tải thông tin…'
            )
          }
        />
      }
      feedback={<ResourceStatus {...resource} errorMessage={notificationError} />}
    >
      {t ? (
        <FillPageArea className="sa-template-editor grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-rows-[minmax(0,1fr)]">
          <ScrollPanel
            title="Tạo phiên bản mới"
            description="Phiên bản đã tạo không sửa được; tạo bản mới rồi kích hoạt để thay bản đang dùng."
          >
            <div className="flex flex-col gap-4">
              <PlaceholderList template={t} />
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
            </div>
          </ScrollPanel>
          <ScrollPanel
            title={`Lịch sử phiên bản (${versions.length})`}
            description="Mới nhất ở trên; bấm một phiên bản để xem nội dung."
            bodyClassName="p-0"
          >
            <div className="[&>details:first-child]:border-t-0">
              {versions.map((v) => (
                <details
                  key={v.templateVersionId}
                  className="sa-template-version"
                  open={openVersion === v.templateVersionId}
                >
                  <summary
                    onClick={(event) => {
                      // One version open at a time keeps the whole list in view.
                      event.preventDefault();
                      setOpenVersion((current) =>
                        current === v.templateVersionId ? null : v.templateVersionId,
                      );
                    }}
                  >
                    <span className="font-semibold text-fg">Phiên bản {v.versionNo}</span>
                    <StatusBadge
                      label={v.isActive ? 'Đang sử dụng' : 'Chưa sử dụng'}
                      tone={v.isActive ? 'success' : 'neutral'}
                    />
                    <span className="text-caption text-fg-muted">
                      {formatDateTime(v.createdAt)}
                    </span>
                    <Icon name="chevronRight" className="h-4 w-4" />
                  </summary>
                  <div className="sa-template-version-body">
                    <DetailList
                      items={[
                        { label: 'Tiêu đề', value: v.subjectTemplate, wide: true },
                        { label: 'Tạo lúc', value: formatDateTime(v.createdAt) },
                        {
                          label: 'Kích hoạt lúc',
                          value: v.activatedAt ? formatDateTime(v.activatedAt) : 'Chưa kích hoạt',
                        },
                      ]}
                    />
                    <pre className="max-h-56! rounded-lg border border-border bg-subtle font-mono text-xs text-fg">
                      {v.bodyTemplate}
                    </pre>
                    <div className="flex flex-wrap items-center gap-2">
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
                                    active?.templateVersionId ?? null,
                                    context,
                                  ),
                                'Đã kích hoạt phiên bản được chọn.',
                              )
                            ).status === 'success'
                          }
                        />
                      ) : null}
                    </div>
                  </div>
                </details>
              ))}
            </div>
            {!versions.length ? (
              <EmptyBlock
                icon="mail"
                title="Chưa có phiên bản"
                description="Tạo phiên bản đầu tiên ở khung “Tạo phiên bản mới”."
              />
            ) : null}
          </ScrollPanel>
        </FillPageArea>
      ) : null}
    </ManagementWorkspace>
  );
}

/** Placeholders the template accepts, required ones marked, written as they appear in the text. */
function PlaceholderList({ template }: { template: EmailTemplate }) {
  if (!template.allowedPlaceholders.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-subtle/40 px-3 py-2">
      <span id="template-placeholders" className="mr-1 text-caption text-fg-secondary">
        Biến thay thế (* bắt buộc):
      </span>
      <ul className="flex flex-wrap gap-1.5" aria-labelledby="template-placeholders">
        {template.allowedPlaceholders.map((name) => {
          const required = template.requiredPlaceholders.includes(name);
          return (
            <li
              key={name}
              className={`rounded-md border bg-surface px-2 py-0.5 font-mono text-xs ${
                required ? 'border-primary text-fg' : 'border-border text-fg-secondary'
              }`}
            >
              {`{{${name}}}`}
              {required ? (
                <>
                  <span aria-hidden="true" className="text-danger">
                    *
                  </span>
                  <span className="sr-only"> (bắt buộc)</span>
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
