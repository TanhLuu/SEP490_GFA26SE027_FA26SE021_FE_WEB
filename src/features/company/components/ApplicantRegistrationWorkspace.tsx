import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import type { RegistrationDocumentChecklist } from '../model/documentTypes';
import { DocumentChecklistNotice } from './DocumentChecklistNotice';
import {
  RegistrationDocumentList,
  RegistrationProgressAside,
  RegistrationReviewStep,
} from './ApplicantRegistrationSections';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { useResource } from '@/shared/hooks/useResource';
import { rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, Icon, StatusBadge } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { BusinessRegistrationForm } from './BusinessRegistrationForm';
import { DocumentUpload } from './DocumentFiles';

import { registrationApi } from '../api/companyApi';
import { RegistrationTimeline } from './RegistrationTimeline';
import {
  REGISTRATION_CARD,
  registrationDate,
  registrationStatusLabels,
} from '../model/registrationPresentation';
import { RegistrationJourney } from './RegistrationJourney';
import { CompanySummary } from './RegistrationCompanySummary';

export function ApplicantRegistrationWorkspace({
  registrationId,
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
  registrationId: string;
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
    registrationApi.get(registrationId, false, signal),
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
  const card = REGISTRATION_CARD;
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
            <RegistrationDocumentList
              registrationId={registrationId}
              documents={documents}
              editable={editable}
              deleteDisabled={!resource.writable || busy || evidence.loading || !!evidence.error}
              onDelete={onDelete}
            />
            {editable ? (
              <div className="mt-5">
                <DocumentUpload
                  key={version(registration)}
                  upload={(form, signal) =>
                    registrationApi.uploadDocument(registrationId, form, {
                      signal,
                      replayOnUnauthorized: false,
                    })
                  }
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
            <RegistrationReviewStep
              company={company}
              industries={rows(resource.data?.industries ?? [])}
              documents={documents}
              filesReady={filesReady}
              returned={returned}
              busy={busy}
              submitting={resource.busy}
              canSubmit={resource.writable && filesReady && !uploading}
              onBack={() => setStep(2)}
              onSubmit={() => void onAction(returned ? 'resubmit' : 'submit')}
            />
          ) : null}
          <details className="rounded-xl border border-border bg-surface p-5">
            <summary className="cursor-pointer text-body font-semibold">Lịch sử hồ sơ</summary>
            <div className="mt-5">
              <ResourceFeedback {...history} />
              <RegistrationTimeline registration={registration} history={history.data ?? []} />
            </div>
          </details>
        </div>
        <RegistrationProgressAside
          editable={editable}
          filesReady={filesReady}
          editing={editing}
          uploading={uploading}
        />
      </div>
    </div>
  );
}
