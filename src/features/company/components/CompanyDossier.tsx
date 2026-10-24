import { Link } from 'react-router';
import { useResource } from '@/shared/hooks/useResource';
import { row, text, type Row } from '@/shared/types/records';
import { Alert, Icon } from '@/shared/ui';
import { RecordPanel, ResourceFeedback } from '@/shared/ui/RecordView';
import { COMPANY_API } from '../model/companyContracts';
import { registrationDate } from '../model/registrationPresentation';
import { DocumentViewButton } from './DocumentPreview';
import { RegistrationTimeline } from './RegistrationTimeline';
import { CompanySectionHeading } from './CompanySectionHeading';

export function CompanyDossier({
  registrationId,
  section,
}: {
  registrationId: string;
  section: 'documents' | 'history';
}) {
  const base = registrationId ? `${COMPANY_API}/business-registrations/${registrationId}` : null;
  const registration = useResource<Row>(base && section === 'history' ? base : null);
  const documents = useResource<Row[]>(
    base && section === 'documents' ? `${base}/documents` : null,
  );
  const history = useResource<Row[]>(base && section === 'history' ? `${base}/history` : null);
  if (!base)
    return (
      <RecordPanel title="Hồ sơ đăng ký">
        <Alert>
          Chưa có hồ sơ đã duyệt được liên kết với tài khoản này.{' '}
          <Link className="underline" to="/business/support">
            Liên hệ hỗ trợ
          </Link>{' '}
          để kiểm tra.
        </Alert>
      </RecordPanel>
    );
  return section === 'documents' ? (
    <RecordPanel title={<CompanySectionHeading icon="shield" title="Hồ sơ & giấy tờ đã nộp" />}>
      <p className="mb-5 text-body text-fg-secondary">
        Giấy tờ thuộc hồ sơ đã được SA duyệt. Bạn có thể xem trực tiếp; hồ sơ đã duyệt không cho
        thay hoặc xóa tệp.
      </p>
      <ResourceFeedback {...documents} />
      {!documents.loading && !documents.error && documents.data?.length === 0 ? (
        <p>Chưa có tài liệu trong hồ sơ này.</p>
      ) : null}
      <ul className="biz-company-documents space-y-3">
        {documents.data?.map((document) => (
          <li
            key={text(document, 'documentId')}
            className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-4"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="biz-document-icon" aria-hidden="true">
                <Icon name="document" className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <h3 className="break-words font-semibold">{text(document, 'fileName')}</h3>
                <p className="mt-1 text-caption text-fg-secondary">
                  {text(document, 'documentTypeName') || 'Giấy tờ doanh nghiệp'}
                </p>
                <p className="mt-1 text-caption text-fg-muted">
                  Ngày nộp: {registrationDate(document.uploadedAt)}
                </p>
              </div>
            </div>
            <DocumentViewButton
              path={`${base}/documents/${text(document, 'documentId')}/view`}
              name={text(document, 'fileName')}
            />
          </li>
        ))}
      </ul>
    </RecordPanel>
  ) : (
    <RecordPanel title={<CompanySectionHeading icon="clock" title="Lịch sử hồ sơ" />}>
      <p className="mb-5 text-body text-fg-secondary">
        Các mốc nộp, bổ sung và xét duyệt hồ sơ doanh nghiệp.
      </p>
      <ResourceFeedback {...registration} />
      <ResourceFeedback {...history} />
      {!registration.loading &&
      !registration.error &&
      !history.loading &&
      !history.error &&
      registration.data &&
      history.data ? (
        <RegistrationTimeline
          registration={row(registration.data.registration)}
          history={history.data}
        />
      ) : null}
    </RecordPanel>
  );
}
