import { text, type Row } from '@/shared/types/records';
import { Alert, Button, Icon } from '@/shared/ui';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { registrationApi } from '../api/companyApi';
import { CompanySummary } from './RegistrationCompanySummary';
import { REGISTRATION_CARD } from '../model/registrationPresentation';

/** Documents of the registration, each viewable; removable while the applicant may edit. */
export function RegistrationDocumentList({
  registrationId,
  documents,
  editable,
  deleteDisabled,
  onDelete,
}: {
  registrationId: string;
  documents: readonly Row[];
  editable: boolean;
  deleteDisabled: boolean;
  onDelete: (document: Row) => void;
}) {
  return (
    <div className="mt-5 space-y-3">
      {documents.map((document) => (
        <div
          key={text(document, 'documentId')}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-page p-4"
        >
          <div className="flex min-w-0 gap-3">
            <Icon name="document" className="mt-1 h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="break-words font-semibold">{text(document, 'fileName')}</p>
              <p className="mt-1 text-caption text-fg-secondary">
                Đã tải lên · {text(document, 'documentTypeName') || 'Giấy tờ doanh nghiệp'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <FilePreviewButton
              load={(signal, page) =>
                registrationApi.viewDocument(
                  registrationId,
                  false,
                  text(document, 'documentId'),
                  signal,
                  page,
                )
              }
              name={text(document, 'fileName')}
            />
            {editable ? (
              <Button
                variant="ghost"
                disabled={deleteDisabled}
                onClick={() => onDelete(document)}
                aria-label={`Xóa tệp ${text(document, 'fileName')}`}
              >
                Xóa tệp
              </Button>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Last step: everything that will be sent for review. */
export function RegistrationReviewStep({
  company,
  industries,
  documents,
  filesReady,
  returned,
  busy,
  submitting,
  canSubmit,
  onBack,
  onSubmit,
}: {
  company: Row;
  industries: Row[];
  documents: readonly Row[];
  filesReady: boolean;
  returned: boolean;
  busy: boolean;
  submitting: boolean;
  canSubmit: boolean;
  onBack: () => void;
  onSubmit: () => void;
}) {
  return (
    <section
      data-active-step="true"
      className={REGISTRATION_CARD}
      aria-labelledby="registration-review-title"
    >
      <h2
        id="registration-review-title"
        tabIndex={-1}
        className="scroll-mt-48 text-h3 font-semibold focus:outline-none"
      >
        Kiểm tra trước khi gửi
      </h2>
      <p className="mb-6 mt-2 text-body text-fg-secondary">
        Thông tin và giấy tờ dưới đây sẽ được gửi tới quản trị nền tảng BizConnect.
      </p>
      <CompanySummary company={company} industries={industries} />
      <div className="mt-6 border-t border-border pt-5">
        <h3 className="font-semibold">Giấy tờ kèm theo</h3>
        <ul className="mt-3 space-y-2">
          {documents.map((document) => (
            <li key={text(document, 'documentId')} className="flex items-center gap-2 text-body">
              <Icon name="check" className="h-4 w-4 text-success" />
              {text(document, 'fileName')}
            </li>
          ))}
        </ul>
      </div>
      {!filesReady ? (
        <div className="mt-4">
          <Alert tone="warning">Cần tải đủ các loại giấy tờ bắt buộc trước khi gửi hồ sơ.</Alert>
        </div>
      ) : null}
      <p className="mt-5 text-caption text-fg-secondary">
        Sau khi gửi, bạn có thể xem lại hồ sơ. Việc chỉnh sửa sẽ mở khi có yêu cầu bổ sung.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <Button variant="outline" disabled={busy} onClick={onBack}>
          Quay lại giấy tờ
        </Button>
        <Button loading={submitting} disabled={!canSubmit} onClick={onSubmit}>
          {returned ? 'Gửi lại' : 'Gửi xét duyệt'}
        </Button>
      </div>
    </section>
  );
}

/** Checklist beside the steps: what is done and what comes next. */
export function RegistrationProgressAside({
  editable,
  filesReady,
  editing,
  uploading,
}: {
  editable: boolean;
  filesReady: boolean;
  editing: boolean;
  uploading: boolean;
}) {
  return (
    <aside className="space-y-4 lg:sticky lg:top-48" aria-label="Hướng dẫn hồ sơ">
      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-semibold">{editable ? 'Hồ sơ của bạn' : 'Các bước đã hoàn tất'}</h2>
        <ul className="mt-4 space-y-4">
          {[
            ['Thông tin doanh nghiệp', true],
            ['Giấy tờ bắt buộc', filesReady],
            ['Gửi xét duyệt', !editable],
          ].map(([label, complete]) => (
            <li key={String(label)} className="flex gap-3 text-body">
              <Icon
                name={complete ? 'check' : 'clock'}
                className={`mt-0.5 h-4 w-4 shrink-0 ${complete ? 'text-success' : 'text-fg-muted'}`}
              />
              <span>{label}</span>
            </li>
          ))}
        </ul>
        {editable ? (
          <p className="mt-5 border-t border-border pt-4 text-caption text-fg-secondary">
            {editing
              ? 'Lưu hoặc hủy chỉnh sửa trước khi chuyển bước.'
              : uploading
                ? 'Đang tải tệp. Vui lòng đợi trước khi chuyển bước.'
                : !filesReady
                  ? 'Bước tiếp theo: tải đủ các giấy tờ còn thiếu.'
                  : 'Đã có giấy tờ. Bạn có thể kiểm tra và gửi hồ sơ.'}
          </p>
        ) : null}
      </section>
      <p className="px-1 text-caption leading-relaxed text-fg-secondary">
        Mỗi tài khoản đăng ký một doanh nghiệp. Tài liệu được dùng để xác minh hồ sơ trên
        BizConnect.
      </p>
    </aside>
  );
}
