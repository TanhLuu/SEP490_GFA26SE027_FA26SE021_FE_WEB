import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { buttonClassName, StatusBadge } from '@/shared/ui';
import { RecordPreview } from '@/shared/ui/RecordPreview';
import { RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { formatDate } from '@/shared/utils/formatMoney';
import { EntityName } from '@/features/directory';
import { adminCompanyApi, registrationApi } from '../api/companyApi';
import { registrationStatusLabels } from '../model/registrationPresentation';
import { CompanyPreviewContent, CompanyPreviewDocumentResource } from './CompanyPreviewContent';

export function AdminCompanyPreview({
  id,
  kind,
  onClose,
}: {
  id: string;
  kind: 'company' | 'registration';
  onClose: () => void;
}) {
  const resource = useResource<Row>(
    (signal) =>
      kind === 'company'
        ? adminCompanyApi.company(encodeURIComponent(id), signal)
        : registrationApi.get(encodeURIComponent(id), true, signal),
    [kind, id],
  );
  const data = resource.data;
  const profile = row(data?.profile ?? {});
  const company = row(kind === 'company' ? (profile.company ?? {}) : (data?.company ?? {}));
  const registration = row(data?.registration ?? {});
  const registrationId = kind === 'company' ? text(data ?? {}, 'registrationId') : id;
  const status = kind === 'company' ? text(company, 'status') : text(registration, 'status');
  const companyLabels: Record<string, string> = {
    ACTIVE: 'Đang hoạt động',
    SUSPENDED: 'Tạm ngưng',
    DEACTIVATED: 'Đã vô hiệu hóa',
  };
  return (
    <RecordPreview
      title={kind === 'company' ? 'Hồ sơ doanh nghiệp' : 'Hồ sơ đăng ký'}
      subtitle={data ? text(company, 'displayName') || text(company, 'legalName') : undefined}
      onClose={onClose}
    >
      <ResourceFeedback {...resource} />
      {data ? (
        <>
          <StatusBadge
            label={
              (kind === 'company' ? companyLabels[status] : registrationStatusLabels[status]) ||
              'Đang cập nhật'
            }
            tone={
              status === 'ACTIVE' || status === 'APPROVED'
                ? 'success'
                : status === 'SUSPENDED'
                  ? 'danger'
                  : 'warning'
            }
          />
          <CompanyPreviewContent
            company={company}
            industries={rows(profile.industries ?? company.industries ?? [])}
          />
          <section className="space-y-3">
            <h3 className="text-caption font-semibold uppercase tracking-wide text-fg-muted">
              {kind === 'company' ? 'Thông tin xác minh' : 'Thông tin hồ sơ'}
            </h3>
            <div className="rounded-lg border border-border p-4">
              <RecordFacts
                value={
                  kind === 'company'
                    ? { verifiedAt: formatDate(text(company, 'verifiedAt')) }
                    : {
                        submittedAt: formatDate(text(registration, 'submittedAt')),
                        reviewedAt: formatDate(text(registration, 'reviewedAt')),
                      }
                }
                fields={
                  kind === 'company'
                    ? { verifiedAt: 'Ngày duyệt' }
                    : { submittedAt: 'Ngày gửi', reviewedAt: 'Ngày xử lý' }
                }
              />
            </div>
          </section>
          {registrationId ? (
            <CompanyPreviewDocumentResource
              key={registrationId}
              load={(signal) =>
                registrationApi.documents(encodeURIComponent(registrationId), true, signal)
              }
              view={(documentId, signal, page) =>
                registrationApi.viewDocument(registrationId, true, documentId, signal, page)
              }
            />
          ) : null}
          {kind === 'company' ? (
            <section className="space-y-3">
              <h3 className="text-caption font-semibold uppercase tracking-wide text-fg-muted">
                Hiệp hội tham gia
              </h3>
              {rows(data.memberships ?? []).length ? (
                <ul className="space-y-2">
                  {rows(data.memberships).map((member) => (
                    <li
                      key={text(member, 'membershipId')}
                      className="rounded-lg border border-border p-3 text-body"
                    >
                      <p className="font-medium text-fg">
                        <EntityName kind="tenant" id={text(member, 'tenantId')} />
                      </p>
                      {member.endsAt ? (
                        <p className="text-caption text-fg-secondary">
                          Hết hạn kỳ: {formatDate(text(member, 'endsAt'))}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body text-fg-muted">Chưa có hiệp hội tham gia.</p>
              )}
            </section>
          ) : null}
          <div className="border-t border-border pt-4">
            <Link
              className={buttonClassName('outline')}
              to={
                kind === 'company'
                  ? `/admin/companies/${encodeURIComponent(id)}`
                  : `/admin/companies/registrations/${encodeURIComponent(id)}`
              }
            >
              {kind === 'company' ? 'Quản lý doanh nghiệp' : 'Xem xét hồ sơ'}
            </Link>
          </div>
        </>
      ) : null}
    </RecordPreview>
  );
}
