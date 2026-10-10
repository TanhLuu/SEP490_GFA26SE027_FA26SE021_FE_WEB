import { useState } from 'react';
import { Link, useParams } from 'react-router';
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
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Mẫu email</h1>
      <ResourceStatus {...resource} errorMessage={notificationError} />
      {resource.data?.map((t) => (
        <Panel key={t.notificationTemplateId} title={t.name}>
          <Facts
            values={{ Mã: t.code, 'Trạng thái': t.status, 'Số phiên bản': t.versions.length }}
          />
          <Link
            className="text-primary underline"
            to={`/admin/notifications/templates/${t.notificationTemplateId}`}
          >
            Phiên bản và nội dung
          </Link>
        </Panel>
      ))}
      {resource.data && !resource.data.length ? (
        <Alert>Chưa có mẫu EMAIL được backend trả về.</Alert>
      ) : null}
    </div>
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
    locale: string;
    subjectTemplate: string | null;
    bodyTemplate: string;
  }>({ locale: 'vi', subjectTemplate: '', bodyTemplate: '' });
  const [seedKey, setSeedKey] = useState(0);
  const t = resource.data;
  return (
    <div className="space-y-5">
      <Link className="text-primary underline" to="/admin/notifications/templates">
        Mẫu email
      </Link>
      <h1 className="text-h1 font-bold">Chi tiết mẫu email</h1>
      <ResourceStatus {...resource} errorMessage={notificationError} />
      {t ? (
        <>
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
              Nội dung phiên bản bất biến. Tạo phiên bản mới để sửa; activation kiểm tra active
              version hiện tại theo locale. Nội dung được hiển thị dạng văn bản an toàn.
            </Alert>
          </Panel>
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
                  locale: String(v.locale ?? '').trim(),
                  subjectTemplate: String(v.subjectTemplate ?? '').trim(),
                  bodyTemplate: String(v.bodyTemplate ?? ''),
                };
                return (
                  await resource.mutate(
                    `${base}/${id}/versions`,
                    { method: 'POST', body: payload },
                    'Đã tạo phiên bản mới, chưa kích hoạt.',
                  )
                ).status === 'success';
              }}
            />
          </Panel>
          {t.versions.map((v) => (
            <Panel key={v.templateVersionId} title={`Phiên bản ${v.versionNo} · ${v.locale}`}>
              <Facts
                values={{
                  'Version ID': v.templateVersionId,
                  'Đang hoạt động': v.isActive,
                  'Tạo lúc': v.createdAt,
                  'Kích hoạt lúc': v.activatedAt,
                  'Tiêu đề': v.subjectTemplate,
                }}
              />
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md bg-subtle p-4 text-body">
                {v.bodyTemplate}
              </pre>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="text-primary underline"
                  disabled={!resource.writable}
                  onClick={() => {
                    setSeed({
                      locale: v.locale,
                      subjectTemplate: v.subjectTemplate,
                      bodyTemplate: v.bodyTemplate,
                    });
                    setSeedKey((k) => k + 1);
                  }}
                >
                  Dùng nội dung cho phiên bản mới
                </button>
                {!v.isActive && t.status === 'ACTIVE' ? (
                  <ConfirmOperation
                    title={`Kích hoạt phiên bản ${v.versionNo} (${v.locale})`}
                    busy={resource.busy}
                    disabled={!resource.writable}
                    description="Thay thế phiên bản đang hoạt động cho cùng locale."
                    onConfirm={async () =>
                      (
                        await resource.mutate(
                          `${base}/${id}/versions/${v.templateVersionId}/activate`,
                          {
                            method: 'POST',
                            body: {
                              expectedActiveVersionId:
                                t.versions.find((p) => p.isActive && p.locale === v.locale)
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
        </>
      ) : null}
    </div>
  );
}
