import { rows, text, type Row } from '@/shared/types/records';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import type { DocumentPage, DownloadedFile } from '@/core/api';
import { useResource } from '@/shared/hooks/useResource';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { CompanyLogoImage } from './CompanyLogoImage';

/** Source-owned private profile; never substitute the public projection for an admin dossier. */
export function CompanyPreviewContent({
  company,
  industries,
  representatives,
}: {
  company: Row;
  industries?: Row[];
  /** The company's owner accounts, when the source returns them. */
  representatives?: Row[];
}) {
  const names = (industries ?? rows(company.industries ?? []))
    .map((item) => text(item, 'name'))
    .filter(Boolean);
  const logo = text(company, 'logoObjectKey');
  const description = text(company, 'description');
  const founded = text(company, 'foundedDate');
  const people = (representatives ?? []).filter((item) => text(item, 'displayName'));
  return (
    <section className="space-y-3" aria-label="Thông tin doanh nghiệp">
      <p className="text-caption font-semibold uppercase tracking-wide text-fg-muted">
        Doanh nghiệp
      </p>
      <div className="space-y-4 rounded-lg border border-border p-4">
        <div className="flex items-center gap-3">
          <CompanyLogoImage
            companyId={text(company, 'companyId')}
            reference={logo}
            className="h-12 w-12 shrink-0 rounded-lg border border-border bg-white object-contain"
          />
          <div className="min-w-0">
            <h3 className="break-words font-semibold text-fg">
              {text(company, 'displayName') || text(company, 'legalName') || 'Doanh nghiệp'}
            </h3>
            {names.length ? (
              <p className="text-caption text-fg-secondary">{names.join(' · ')}</p>
            ) : null}
          </div>
        </div>
        {company.verified === true ? (
          <p className="text-caption font-semibold text-success">Hồ sơ đã được nền tảng duyệt</p>
        ) : null}
        {description ? (
          <div>
            <p className="text-caption text-fg-muted">Giới thiệu</p>
            <p className="whitespace-pre-line break-words text-body text-fg-secondary">
              {description}
            </p>
          </div>
        ) : null}
        <dl className="grid gap-x-6 gap-y-3 text-body sm:grid-cols-2">
          {Object.entries({
            taxId: 'Mã số thuế',
            legalName: 'Tên pháp lý',
            address: 'Địa chỉ',
            email: 'Email',
            phone: 'Điện thoại',
          }).map(([key, label]) =>
            text(company, key) ? (
              <div key={key} className={key === 'address' ? 'sm:col-span-2' : undefined}>
                <dt className="text-caption text-fg-muted">{label}</dt>
                <dd className="break-words text-fg-secondary">{text(company, key)}</dd>
              </div>
            ) : null,
          )}
          {founded ? (
            <div>
              <dt className="text-caption text-fg-muted">Ngày thành lập</dt>
              <dd className="text-fg-secondary">
                {new Date(`${founded}T00:00:00+07:00`).toLocaleDateString('vi-VN', {
                  timeZone: 'Asia/Ho_Chi_Minh',
                })}
              </dd>
            </div>
          ) : null}
          {people.length ? (
            <div>
              <dt className="text-caption text-fg-muted">Người đại diện</dt>
              {people.map((person) => (
                <dd
                  key={text(person, 'email') || text(person, 'displayName')}
                  className="break-words text-fg-secondary"
                >
                  {[text(person, 'displayName'), text(person, 'email'), text(person, 'phone')]
                    .filter(Boolean)
                    .join(' · ')}
                </dd>
              ))}
            </div>
          ) : null}
        </dl>
      </div>
    </section>
  );
}
/** Opens one document of the previewed company; supplied by the API that owns those documents. */
export type DocumentViewer = (
  documentId: string,
  signal: AbortSignal,
  page: DocumentPage,
) => Promise<DownloadedFile>;

export function CompanyPreviewDocuments({
  documents,
  view,
}: {
  documents: Row[];
  view: DocumentViewer;
}) {
  return (
    <section className="space-y-3" aria-label="Tài liệu doanh nghiệp">
      <h3 className="text-caption font-semibold uppercase tracking-wide text-fg-muted">
        Tài liệu doanh nghiệp
      </h3>
      {documents.length ? (
        <ul className="space-y-2">
          {documents.map((document) => (
            <li
              key={text(document, 'documentId')}
              className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
            >
              <span className="min-w-0 break-words text-body">{text(document, 'fileName')}</span>
              <FilePreviewButton
                load={(signal, page) => view(text(document, 'documentId'), signal, page)}
                name={text(document, 'fileName')}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body text-fg-muted">Chưa có tài liệu để xem.</p>
      )}
    </section>
  );
}
export function CompanyPreviewDocumentResource({
  load,
  view,
}: {
  load: (signal: AbortSignal) => Promise<Row[]>;
  view: DocumentViewer;
}) {
  const resource = useResource<Row[]>(load);
  return (
    <>
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <CompanyPreviewDocuments documents={rows(resource.data)} view={view} />
      ) : null}
    </>
  );
}
