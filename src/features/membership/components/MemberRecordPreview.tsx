import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import { buttonClassName, FormDialog, StatusBadge } from '@/shared/ui';
import { RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { formatDate } from '@/shared/utils/formatMoney';
import {
  CompanyPreviewContent,
  CompanyPreviewDocuments,
} from '@/features/company/components/CompanyPreviewContent';
import { associationPath } from '../model/membershipContracts';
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
  const base = `${associationPath(tenantId)}/${kind === 'member' ? 'memberships' : 'membership-applications'}/${encodeURIComponent(id)}`;
  const detail = useResource<Row>(base);
  const profile = useResource<Row>(kind === 'member' ? `${base}/profile` : null);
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
          {source ? <CompanyPreviewContent company={company} /> : null}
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
              base={kind === 'member' ? `${base}/documents` : `${base}/approved-business-documents`}
            />
          ) : null}
          <div className="border-t border-border pt-4">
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
      <div className="space-y-5 [&_dl]:grid-cols-1">{content}</div>
    </FormDialog>
  );
}
