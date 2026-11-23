import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { buttonClassName, FormDialog, StatusBadge } from '@/shared/ui';
import { RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { formatDate } from '@/shared/utils/formatMoney';
import { CompanyPreviewContent, CompanyPreviewDocuments } from '@/features/company';
import { applicationApi, membershipApi } from '../api/membershipApi';
import { applicationStatus, membershipStatus } from '../model/businessMembershipPresentation';

export function MemberRecordPreview({
  tenantId,
  id,
  kind,
  onClose,
}: {
  tenantId: string;
  id: string;
  kind: 'member' | 'application';
  onClose: () => void;
}) {
  const scope = { association: true, scopeId: tenantId };
  const recordId = encodeURIComponent(id);
  const detail = useResource<Row>(
    (signal) =>
      kind === 'member'
        ? membershipApi.membership(scope, recordId, signal)
        : applicationApi.get(scope, recordId, signal),
    [tenantId, kind, id],
  );
  const profile = useResource<Row>(
    kind === 'member' ? (signal) => membershipApi.profile(scope, recordId, signal) : null,
    [tenantId, kind, id],
  );
  const source = kind === 'member' ? profile.data : detail.data;
  const record =
    kind === 'member' ? detail.data : detail.data ? row(detail.data.application) : undefined;
  const company = row(source?.company ?? {});
  const registration = row(
    source?.[kind === 'member' ? 'registration' : 'approvedBusinessRegistration'] ?? {},
  );
  const companyName = text(company, 'displayName') || text(company, 'legalName') || 'Doanh nghiệp';
  const status = record ? text(record, 'status') : '';
  const label = kind === 'member' ? membershipStatus[status] : applicationStatus[status]?.label;
  const title = kind === 'member' ? 'Hồ sơ hội viên' : 'Hồ sơ gia nhập';
  const content = (
    <>
      <ResourceFeedback {...detail} />
      {kind === 'member' ? <ResourceFeedback {...profile} /> : null}
      {record ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-subtle/40 px-4 py-3">
            <span className="text-caption font-semibold uppercase tracking-wide text-fg-muted">
              Trạng thái hồ sơ
            </span>
            <StatusBadge
              tone={
                status === 'ACTIVE' || status === 'APPROVED'
                  ? 'success'
                  : status === 'SUBMITTED' || status === 'PENDING_FEE'
                    ? 'warning'
                    : 'neutral'
              }
              label={label || 'Đang cập nhật'}
            />
          </div>
          {source ? (
            <CompanyPreviewContent
              company={company}
              representatives={kind === 'member' ? rows(source.accounts ?? []) : undefined}
            />
          ) : null}
          <section className="space-y-3">
            <h3 className="text-caption font-semibold uppercase tracking-wide text-fg-muted">
              {kind === 'member' ? 'Thông tin hội viên' : 'Thông tin yêu cầu'}
            </h3>
            <div className="rounded-lg border border-border p-4">
              <RecordFacts
                value={{
                  ...record,
                  startsAt: formatDate(text(record, 'startsAt')),
                  endsAt: formatDate(text(record, 'endsAt')),
                  createdAt: formatDate(text(record, 'createdAt')),
                  submittedAt: formatDate(text(record, 'submittedAt')),
                }}
                fields={
                  kind === 'member'
                    ? {
                        membershipId: 'Mã hội viên',
                        packageName: 'Gói đang sử dụng',
                        createdAt: 'Ngày gia nhập',
                        startsAt: 'Bắt đầu kỳ',
                        endsAt: 'Hết hạn kỳ',
                      }
                    : { submittedAt: 'Ngày nộp' }
                }
              />
            </div>
          </section>
          {source ? (
            <CompanyPreviewDocuments
              documents={rows(registration.documents ?? [])}
              view={(documentId, signal, page) =>
                kind === 'member'
                  ? membershipApi.viewDocument(scope, recordId, documentId, signal, page)
                  : applicationApi.viewApprovedDocument(scope, recordId, documentId, signal, page)
              }
            />
          ) : null}
          <div className="flex justify-end border-t border-border pt-4">
            <Link
              className={buttonClassName('outline')}
              to={
                kind === 'member'
                  ? `/association/memberships/${encodeURIComponent(id)}`
                  : `/association/membership-applications/${encodeURIComponent(id)}`
              }
            >
              {kind === 'member' ? 'Quản lý hội viên' : 'Xem xét hồ sơ'}
            </Link>
          </div>
        </>
      ) : null}
    </>
  );
  return (
    <FormDialog
      open
      title={title}
      description={source ? companyName : undefined}
      size="xl"
      onClose={onClose}
    >
      <div className="space-y-6">{content}</div>
    </FormDialog>
  );
}
