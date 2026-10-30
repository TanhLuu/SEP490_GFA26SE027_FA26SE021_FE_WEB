import { apiRequest } from '@/core/api';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import type { RegistrationDocumentChecklist } from '../model/documentTypes';
import { DocumentChecklistNotice } from './DocumentChecklistNotice';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { useResource } from '@/shared/hooks/useResource';
import { rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, Icon, StatusBadge } from '@/shared/ui';
import { RecordFacts, ResourceFeedback } from '@/shared/ui/RecordView';
import { BusinessRegistrationForm } from './BusinessRegistrationForm';
import { DocumentUpload } from './DocumentFiles';
import { DocumentViewButton } from './DocumentPreview';
import { RegistrationTimeline } from './RegistrationTimeline';
import { registrationDate, registrationStatusLabels } from '../model/registrationPresentation';

const STEPS = [
  { title: 'Thông tin doanh nghiệp', hint: 'Điền theo giấy đăng ký kinh doanh' },
  { title: 'Giấy tờ xác minh', hint: 'Tải giấy chứng nhận của doanh nghiệp' },
  { title: 'Kiểm tra và gửi', hint: 'Xem lại trước khi gửi xét duyệt' },
];

export function RegistrationJourney({
  active,
  onSelect,
  disabled = false,
  canReview = true,
}: {
  active: number;
  onSelect?: (step: number) => void;
  disabled?: boolean;
  canReview?: boolean;
}) {
  return (
    <ol aria-label="Các bước đăng ký doanh nghiệp" className="grid gap-2 sm:grid-cols-3">
      {STEPS.map((step, index) => (
        <li key={step.title}>
          <button
            type="button"
            disabled={!onSelect || disabled || (index === 2 && !canReview)}
            onClick={() => onSelect?.(index + 1)}
            aria-current={active === index + 1 ? 'step' : undefined}
            aria-label={`Bước ${index + 1}: ${step.title}`}
            className={`flex h-full w-full items-center gap-3 rounded-xl border p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default ${active === index + 1 ? 'border-primary bg-primary-subtle' : 'border-border bg-surface'}`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-body font-semibold ${active === index + 1 ? 'bg-primary text-white' : 'bg-subtle text-fg-secondary'}`}
            >
              {index + 1}
            </span>
            <span>
              <span className="block text-body font-semibold text-fg">{step.title}</span>
              <span className="mt-1 hidden text-caption text-fg-secondary sm:block">
                {step.hint}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

const factFields = {
  legalName: 'Tên pháp lý',
  displayName: 'Tên hiển thị',
  taxId: 'Mã số thuế',
  foundedDate: 'Ngày thành lập',
  email: 'Email doanh nghiệp',
  phone: 'Số điện thoại doanh nghiệp',
  address: 'Địa chỉ doanh nghiệp',
  description: 'Giới thiệu',
};
function CompanySummary({ company, industries }: { company: Row; industries: Row[] }) {
  return (
    <div className="space-y-5">
      <RecordFacts
        value={company}
        fields={factFields}
        renderValue={(key) =>
          key === 'foundedDate'
            ? new Date(text(company, key)).toLocaleDateString('vi-VN', {
                timeZone: 'Asia/Ho_Chi_Minh',
              })
            : text(company, key) || 'Chưa có'
        }
      />
      <div>
        <p className="text-caption text-fg-muted">Ngành nghề</p>
        <p className="mt-1 text-body">
          {industries.map((x) => text(x, 'name')).join(', ') || 'Chưa chọn'}
        </p>
      </div>
    </div>
  );
}

export function ApplicantRegistrationWorkspace({
  base,
  resource,
  evidence,
  history,
  reason,
  approval,
  onSave,
  onAction,
  onDelete,
  onRefresh,
}: {
  base: string;
  resource: ReturnType<typeof useResource<Row>>;
  evidence: ReturnType<typeof useResource<Row[]>>;
  history: ReturnType<typeof useResource<Row[]>>;
  reason: string;
  approval: ReactNode;
  onSave: (fields: Row) => Promise<boolean>;
  onAction: (action: string) => Promise<boolean>;
  onDelete: (document: Row) => void;
  onRefresh: () => void;
}) {
  const registration = resource.data?.registration as Row;
  const company = resource.data?.company as Row;
  const status = text(registration, 'status');
  const editable = ['DRAFT', 'NEED_MORE_INFO', 'REJECTED'].includes(status);
  const returned = ['NEED_MORE_INFO', 'REJECTED'].includes(status);
  const [step, setStep] = useState(() => (editable ? 2 : 0));
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const checklist = resource.data?.documentChecklist as RegistrationDocumentChecklist | undefined;
  const active = editable
    ? step === 1 || (step === 3 && checklist?.isComplete === true)
      ? step
      : 2
    : step === 1 || step === 2
      ? step
      : 0;
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const heading = content.current?.querySelector<HTMLElement>('[data-active-step="true"] h2');
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView?.({ block: 'start' });
  }, [active]);
  const documents = evidence.data ?? [];
  const filesReady =
    !editable ||
    (!!checklist?.isComplete &&
      !resource.loading &&
      !resource.error &&
      !evidence.loading &&
      !evidence.error);
  const check = useSubmitAction((signal: AbortSignal) =>
    apiRequest<Row>(base, { authenticated: true, signal }),
  );
  async function continueToReview() {
    if (!filesReady) {
      setStep(2);
      return;
    }
    setCheckError(false);
    const result = await check.run();
    if (result.status === 'success') {
      const current = result.value.documentChecklist as RegistrationDocumentChecklist | undefined;
      setStep(current?.isComplete ? 3 : 2);
      onRefresh();
    } else if (result.status === 'error') setCheckError(true);
  }
  const busy = resource.busy || uploading || check.pending;
  const locked = busy || (editable && editing);
  useEffect(() => {
    if (!editable) return;
    const refresh = () => {
      if (!busy && !editing) onRefresh();
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [editable, busy, editing, onRefresh]);
  const card = 'rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-7';
  const statusHint = editable
    ? returned
      ? 'Bổ sung trên hồ sơ này và gửi lại. Bạn không cần tạo hồ sơ mới.'
      : 'Thông tin đã được lưu. Hoàn tất giấy tờ rồi gửi hồ sơ để được xét duyệt.'
    : status === 'APPROVED'
      ? 'Hồ sơ doanh nghiệp đã được duyệt.'
      : 'Bạn đã hoàn thành việc gửi hồ sơ. Quản trị nền tảng sẽ kiểm tra và phản hồi tại đây.';

  return (
    <div className="space-y-5">
      <section
        aria-label="Tình trạng hồ sơ"
        className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary">
              <Icon
                name={editable ? 'business' : status === 'APPROVED' ? 'check' : 'clock'}
                className="h-5 w-5"
              />
            </span>
            <div>
              <p className="text-h3 font-semibold">
                {text(company, 'displayName') || 'Doanh nghiệp của bạn'}
              </p>
              <p className="mt-1 text-body text-fg-secondary">{statusHint}</p>
            </div>
          </div>
          <StatusBadge
            label={registrationStatusLabels[status] ?? 'Chưa xác định'}
            tone={returned ? 'warning' : status === 'APPROVED' ? 'success' : 'info'}
          />
        </div>
        {reason ? (
          <div className="mt-4">
            <Alert
              tone={returned ? 'warning' : 'info'}
              title={status === 'NEED_MORE_INFO' ? 'Nội dung cần bổ sung' : 'Lý do xét duyệt'}
            >
              {reason}
            </Alert>
          </div>
        ) : null}
        {!editable ? (
          <div className="mt-4 space-y-3">
            {approval}
            <div className="flex flex-wrap items-center gap-4 text-caption text-fg-secondary">
              {registration.submittedAt ? (
                <span>Đã gửi: {registrationDate(registration.submittedAt)}</span>
              ) : null}
              <Button variant="outline" disabled={resource.loading || busy} onClick={onRefresh}>
                Cập nhật trạng thái
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      {editable ? (
        <RegistrationJourney
          active={active}
          onSelect={(value) => {
            if (value === 3) void continueToReview();
            else setStep(value);
          }}
          disabled={locked}
          canReview={filesReady}
        />
      ) : (
        <nav
          aria-label="Xem hồ sơ đã gửi"
          className="flex gap-2 overflow-x-auto rounded-xl border border-border bg-surface p-2"
        >
          {[
            [0, 'Tình trạng'],
            [1, 'Thông tin doanh nghiệp'],
            [2, 'Giấy tờ đã gửi'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-current={active === value ? 'page' : undefined}
              onClick={() => setStep(Number(value))}
              className="min-h-11 whitespace-nowrap rounded-lg px-4 text-body font-semibold text-fg-secondary aria-[current=page]:bg-primary-subtle aria-[current=page]:text-primary"
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      <div ref={content} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-5">
          {!editable && active === 0 ? (
            <section
              data-active-step="true"
              className={card}
              aria-labelledby="registration-waiting-title"
            >
              <h2
                id="registration-waiting-title"
                tabIndex={-1}
                className="scroll-mt-48 text-h3 font-semibold focus:outline-none"
              >
                {status === 'APPROVED' ? 'Hồ sơ đã được duyệt' : 'Theo dõi kết quả xét duyệt'}
              </h2>
              <p className="mt-3 text-body text-fg-secondary">
                {status === 'APPROVED'
                  ? 'Danh sách hiệp hội sẽ mở khi hệ thống xác nhận quyền truy cập doanh nghiệp.'
                  : 'Bạn có thể rời trang và quay lại sau. Nếu cần bổ sung, nội dung yêu cầu sẽ được hiển thị rõ trên hồ sơ này.'}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => setStep(1)}>
                  Xem thông tin hồ sơ
                </Button>
                <Button variant="outline" onClick={() => setStep(2)}>
                  Xem giấy tờ đã gửi
                </Button>
              </div>
            </section>
          ) : null}
          <section
            data-active-step={active === 1}
            hidden={active !== 1}
            className={active === 1 ? card : 'hidden'}
            aria-labelledby="registration-information-title"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2
                id="registration-information-title"
                tabIndex={-1}
                className="scroll-mt-48 text-h3 font-semibold focus:outline-none"
              >
                Thông tin doanh nghiệp
              </h2>
              {editable && !editing ? (
                <Button
                  variant="outline"
                  disabled={!resource.writable || busy}
                  onClick={() => setEditing(true)}
                >
                  Chỉnh sửa thông tin
                </Button>
              ) : null}
            </div>
            {editing && editable ? (
              <>
                <BusinessRegistrationForm
                  key={version(registration)}
                  initial={{ ...company, industries: resource.data?.industries ?? [] }}
                  busy={!resource.writable || uploading}
                  submitLabel="Lưu và tiếp tục"
                  onSave={async (fields) => {
                    if (await onSave(fields)) {
                      setEditing(false);
                      setStep(2);
                    }
                  }}
                />
                <Button variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
                  Hủy chỉnh sửa
                </Button>
              </>
            ) : (
              <>
                <CompanySummary
                  company={company}
                  industries={rows(resource.data?.industries ?? [])}
                />
                {editable ? (
                  <div className="mt-6 border-t border-border pt-5">
                    <Button disabled={busy} onClick={() => setStep(2)}>
                      Tiếp tục: Giấy tờ xác minh
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </section>
          <section
            data-active-step={active === 2}
            hidden={active !== 2}
            className={active === 2 ? card : 'hidden'}
            aria-labelledby="registration-documents-title"
          >
            <h2
              id="registration-documents-title"
              tabIndex={-1}
              className="scroll-mt-48 text-h3 font-semibold focus:outline-none"
            >
              {editable ? 'Giấy tờ xác minh doanh nghiệp' : 'Giấy tờ đã gửi'}
            </h2>
            <p className="mt-2 text-body text-fg-secondary">
              {editable
                ? 'Tải giấy chứng nhận đăng ký doanh nghiệp rõ nét, đầy đủ các trang.'
                : 'Mở tài liệu để xem trực tiếp trên BizConnect.'}
            </p>
            <ResourceFeedback {...evidence} />
            {editable ? (
              <div className="mt-4">
                <DocumentChecklistNotice checklist={checklist} />
              </div>
            ) : null}
            {checkError ? (
              <Alert tone="danger">Chưa kiểm tra được giấy tờ. Vui lòng thử lại.</Alert>
            ) : null}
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
                    <DocumentViewButton
                      path={`${base}/documents/${text(document, 'documentId')}/view`}
                      name={text(document, 'fileName')}
                    />
                    {editable ? (
                      <Button
                        variant="ghost"
                        disabled={
                          !resource.writable || busy || evidence.loading || !!evidence.error
                        }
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
            {editable ? (
              <div className="mt-5">
                <DocumentUpload
                  key={version(registration)}
                  path={base}
                  documentCount={documents.length}
                  uploadedTypes={documents.map((document) => text(document, 'documentType'))}
                  catalogTypes={checklist?.types ?? []}
                  version={version(registration)}
                  disabled={!resource.writable || evidence.loading || !!evidence.error}
                  onBusyChange={(value) => {
                    setUploading(value);
                    if (value) setStep(2);
                  }}
                  onUploaded={onRefresh}
                />
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                  <Button variant="ghost" disabled={busy} onClick={() => setStep(1)}>
                    Quay lại thông tin
                  </Button>
                  <Button
                    disabled={!filesReady || busy || !resource.writable}
                    onClick={() => void continueToReview()}
                  >
                    Tiếp tục: Kiểm tra và gửi
                  </Button>
                </div>
              </div>
            ) : documents.length === 0 && !evidence.loading && !evidence.error ? (
              <p className="mt-4 text-body text-fg-secondary">Chưa có giấy tờ trong hồ sơ này.</p>
            ) : null}
          </section>
          {editable && active === 3 ? (
            <section
              data-active-step="true"
              className={card}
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
              <CompanySummary
                company={company}
                industries={rows(resource.data?.industries ?? [])}
              />
              <div className="mt-6 border-t border-border pt-5">
                <h3 className="font-semibold">Giấy tờ kèm theo</h3>
                <ul className="mt-3 space-y-2">
                  {documents.map((document) => (
                    <li
                      key={text(document, 'documentId')}
                      className="flex items-center gap-2 text-body"
                    >
                      <Icon name="check" className="h-4 w-4 text-success" />
                      {text(document, 'fileName')}
                    </li>
                  ))}
                </ul>
              </div>
              {!filesReady ? (
                <div className="mt-4">
                  <Alert tone="warning">
                    Cần tải đủ các loại giấy tờ bắt buộc trước khi gửi hồ sơ.
                  </Alert>
                </div>
              ) : null}
              <p className="mt-5 text-caption text-fg-secondary">
                Sau khi gửi, bạn có thể xem lại hồ sơ. Việc chỉnh sửa sẽ mở khi có yêu cầu bổ sung.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                <Button variant="outline" disabled={busy} onClick={() => setStep(2)}>
                  Quay lại giấy tờ
                </Button>
                <Button
                  loading={resource.busy}
                  disabled={!resource.writable || !filesReady || uploading}
                  onClick={() => void onAction(returned ? 'resubmit' : 'submit')}
                >
                  {returned ? 'Gửi lại' : 'Gửi xét duyệt'}
                </Button>
              </div>
            </section>
          ) : null}
          <details className="rounded-xl border border-border bg-surface p-5">
            <summary className="cursor-pointer text-body font-semibold">Lịch sử hồ sơ</summary>
            <div className="mt-5">
              <ResourceFeedback {...history} />
              <RegistrationTimeline registration={registration} history={history.data ?? []} />
            </div>
          </details>
        </div>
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
      </div>
    </div>
  );
}
