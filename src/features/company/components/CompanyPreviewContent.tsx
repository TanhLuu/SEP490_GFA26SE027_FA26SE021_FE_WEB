import { rows, text, type Row } from '@/shared/types/records';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { useResource } from '@/shared/hooks/useResource';
import { DocumentViewButton } from './DocumentPreview';

/** Source-owned private profile; never substitute the public projection for an admin dossier. */
export function CompanyPreviewContent({
  company,
  industries,
}: {
  company: Row;
  industries?: Row[];
}) {
  const names = (industries ?? rows(company.industries ?? []))
    .map((item) => text(item, 'name'))
    .filter(Boolean);
  return (
    <section className="space-y-3" aria-label="Thông tin doanh nghiệp">
      <p className="text-caption font-semibold uppercase tracking-wide text-fg-muted">
        Doanh nghiệp
      </p>
      <div className="space-y-2 rounded-lg border border-border p-4">
        <h3 className="break-words font-semibold text-fg">
          {text(company, 'displayName') || text(company, 'legalName') || 'Doanh nghiệp'}
        </h3>
        {names.length ? (
          <p className="text-caption text-fg-secondary">{names.join(' · ')}</p>
        ) : null}
        <dl className="space-y-2 text-body">
          {Object.entries({
            taxId: 'Mã số thuế',
            legalName: 'Tên pháp lý',
            address: 'Địa chỉ',
            email: 'Email',
            phone: 'Điện thoại',
          }).map(([key, label]) =>
            text(company, key) ? (
              <div key={key}>
                <dt className="text-caption text-fg-muted">{label}</dt>
                <dd className="break-words text-fg-secondary">{text(company, key)}</dd>
              </div>
            ) : null,
          )}
        </dl>
      </div>
    </section>
  );
}
export function CompanyPreviewDocuments({ documents, base }: { documents: Row[]; base: string }) {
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
              <DocumentViewButton
                path={`${base}/${encodeURIComponent(text(document, 'documentId'))}/view`}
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
export function CompanyPreviewDocumentResource({ base }: { base: string }) {
  const resource = useResource<Row[]>(base);
  return (
    <>
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <CompanyPreviewDocuments documents={rows(resource.data)} base={base} />
      ) : null}
    </>
  );
}
