import { useRef, useState, type ChangeEvent } from 'react';
import type { DocumentPage, DownloadedFile } from '@/core/api';
import { AppError } from '@/core/errors';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  Icon,
  Panel,
  StatusBadge,
  TextField,
  Timeline,
} from '@/shared/ui';
import { issuableTaxId, TAX_ID_RULE } from '@/shared/validation/taxId';
import { FilterTabs, ListPanel } from '@/shared/ui/ListToolbar';
import { SideSheet } from '@/shared/ui/SideSheet';
import { documentRequestStatus, documentRequestTerms } from '@/shared/utils/documentRequest';
import { fileCountMessage, proofFileError } from '@/shared/utils/fileMessages';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { legalApi } from '../api/legalApi';
import {
  isEditable,
  legalBadge,
  legalDates,
  legalTitle,
  legalStepTitle,
  submittedSource,
  type AssociationLegalView,
  type LegalDocument,
  type LegalDossierRef,
  type LegalScope,
  type LegalVerificationView,
  type SubmittedDocument,
} from '../model/legalVerification';
import { tenantChangeApi } from '../api/tenantChangeApi';
import { useResourceAction } from '../model/useResourceAction';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';
import { LegalDocumentTable } from './LegalDocumentTable';

const ACCEPTED = ['application/pdf', 'image/png', 'image/jpeg'];
const MAX_BYTES = 5 * 1024 * 1024;
/** Files one document type takes in the dossier (both sides of an ID card, a multi-page licence). */
const MAX_FILES_PER_TYPE = 5;
/** Files the whole dossier holds at a time. */
const MAX_DOCUMENTS = 20;

const size = (bytes: number) =>
  bytes >= 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** What the association has to do now, in plain words, from its legal state and latest request. */
function nextStep(view: AssociationLegalView): string {
  const v = view.current?.verification;
  if (v?.status === 'SUBMITTED')
    return 'Không cần làm gì. Hồ sơ đang chờ nền tảng duyệt; bạn sẽ nhận thông báo khi có kết quả.';
  if (v && view.current?.selfSubmitted && isEditable(v.status) && !view.current.overdue)
    return `Kiểm tra lại tệp rồi bấm “Gửi hồ sơ” trước ${formatDateTime(v.dueAt)}, hoặc hủy nếu không cần nữa.`;
  if (v && isEditable(v.status)) {
    const due = v.dueAt && !view.current?.overdue ? ` trước ${formatDateTime(v.dueAt)}` : '';
    if (v.status === 'NEED_MORE_INFO')
      return `Tải thêm giấy tờ theo yêu cầu bổ sung rồi bấm “Gửi hồ sơ”${due}.`;
    if (v.kind === 'REVERIFICATION' && v.severity !== 'SUSPEND')
      return `Tải những giấy tờ bạn có ở mục “Giấy tờ cần nộp” (ít nhất 1 tệp) rồi bấm “Gửi hồ sơ”${due}.`;
    return `Tải đủ giấy tờ bắt buộc ở mục “Giấy tờ cần nộp” rồi bấm “Gửi hồ sơ”${due}.`;
  }
  if (view.verifiedAt)
    return 'Không cần làm gì. Nền tảng sẽ thông báo nếu cần hiệp hội nộp lại giấy tờ.';
  return 'Tải giấy tờ ở mục “Giấy tờ cần nộp” rồi bấm “Gửi hồ sơ” để nền tảng xác minh.';
}

/** Legal standing, the latest request and the next step, one labelled row each. */
function LegalStanding({ view }: { view: AssociationLegalView }) {
  const current = view.current;
  const v = current?.verification;
  const dates = v ? documentRequestStatus(legalDates(v)) : null;
  const onboarding = view.tenantStatus === 'PENDING';
  const row = 'grid gap-1 px-5 py-3.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4';
  const term = 'text-[13px] font-medium text-fg-secondary';
  return (
    <section
      aria-label="Tình trạng pháp lý"
      className="overflow-hidden rounded-[14px] border border-border bg-surface"
    >
      <dl className="divide-y divide-border">
        <div className={row}>
          <dt className={term}>Tình trạng</dt>
          <dd className="flex flex-col items-start gap-1">
            <StatusBadge
              tone={view.verifiedAt ? 'success' : 'warning'}
              label={view.verifiedAt ? 'Đã xác minh pháp lý' : 'Chưa xác minh pháp lý'}
            />
            <span className="text-sm text-fg-secondary">
              {view.verifiedAt
                ? `Nền tảng đã duyệt hồ sơ pháp lý của hiệp hội ngày ${formatDateTime(view.verifiedAt)}.`
                : onboarding
                  ? 'Hiệp hội cần được nền tảng duyệt hồ sơ pháp lý trước khi chọn gói và thanh toán.'
                  : 'Nền tảng chưa có hồ sơ pháp lý đã duyệt của hiệp hội.'}
            </span>
          </dd>
        </div>
        {current && v && (isEditable(v.status) || v.status === 'SUBMITTED') ? (
          <div className={row}>
            <dt className={term}>{current.selfSubmitted ? 'Hồ sơ đang mở' : 'Yêu cầu hiện tại'}</dt>
            <dd className="flex flex-col gap-1 text-sm">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-fg">
                  {legalTitle(v.kind, current.selfSubmitted)}
                </span>
                <StatusBadge {...legalBadge(v)} />
              </span>
              {dates ? (
                <span className={dates.late ? 'font-semibold text-danger' : 'text-fg-secondary'}>
                  {dates.text}
                </span>
              ) : null}
              {v.kind === 'REVERIFICATION' && v.reason && !current.selfSubmitted ? (
                <span className="text-fg-secondary">Nền tảng yêu cầu vì: {v.reason}</span>
              ) : null}
              {v.decisionReason ? (
                <span className="text-fg-secondary">Nền tảng cần bổ sung: {v.decisionReason}</span>
              ) : null}
              {v.kind === 'REVERIFICATION' && isEditable(v.status) && !current.overdue ? (
                <span className={v.severity === 'SUSPEND' ? 'text-danger' : 'text-fg-secondary'}>
                  {documentRequestTerms('Hiệp hội', v.severity === 'SUSPEND')}
                </span>
              ) : null}
            </dd>
          </div>
        ) : null}
        <div className={row}>
          <dt className={term}>Việc cần làm</dt>
          <dd className="text-sm font-medium text-fg">{nextStep(view)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** Every file the association has sent: dossier files and change-request evidence. */
export function SubmittedDocumentsTable({
  view,
  scope,
  variant = 'table',
}: {
  view: AssociationLegalView;
  scope: LegalScope;
  /** `list`: one compact row per file, for a narrow column. */
  variant?: 'table' | 'list';
}) {
  if (view.submittedDocuments.length === 0)
    return <p className="text-body text-fg-secondary">Hiệp hội chưa nộp giấy tờ nào.</p>;
  // Change-request evidence opens through its own route; dossier files through the dossier route.
  const loader = (row: SubmittedDocument) =>
    row.source === 'CHANGE_REQUEST'
      ? changeAttachment(scope, row.sourceId, row.fileId)
      : (signal: AbortSignal, page: DocumentPage) =>
          legalApi.viewDocument(scope, row.fileId, signal, page);
  if (variant === 'list')
    return (
      <ul aria-label="Giấy tờ đã nộp" className="divide-y divide-border">
        {view.submittedDocuments.map((row) => {
          const load = loader(row);
          return (
            <li key={row.fileId} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg">
                  {row.documentTypeName ?? 'Tệp chứng minh'}
                </p>
                <p className="truncate text-xs text-fg-secondary" title={row.fileName}>
                  {row.fileName} · {size(row.size)}
                </p>
                <p className="text-xs text-fg-muted">
                  {submittedSource[row.source]} · {formatDateTime(row.uploadedAt)}
                  {row.removedAt ? ' · Đã gỡ khỏi hồ sơ hiện tại' : ''}
                </p>
              </div>
              {load ? <FilePreviewButton compact load={load} name={row.fileName} /> : null}
            </li>
          );
        })}
      </ul>
    );
  return (
    <DataTable<SubmittedDocument>
      caption="Giấy tờ đã nộp"
      rows={view.submittedDocuments}
      rowKey={(row) => row.fileId}
      columns={[
        {
          header: 'Giấy tờ',
          cell: (row) => (
            <div className="min-w-0">
              <p className="font-medium">{row.documentTypeName ?? 'Tệp chứng minh'}</p>
              <p className="truncate text-caption text-fg-secondary">
                {row.fileName} · {size(row.size)}
                {row.removedAt ? ' · Đã gỡ khỏi hồ sơ hiện tại' : ''}
              </p>
            </div>
          ),
        },
        {
          header: 'Nộp trong',
          cell: (row) => submittedSource[row.source],
        },
        {
          header: 'Thời điểm',
          cell: (row) => formatDateTime(row.uploadedAt),
        },
        {
          header: '',
          cell: (row) => {
            const load = loader(row);
            return load ? <FilePreviewButton load={load} name={row.fileName} /> : null;
          },
        },
      ]}
    />
  );
}

function changeAttachment(
  scope: LegalScope,
  requestId: string,
  attachmentId: string,
): ((signal: AbortSignal, page: DocumentPage) => Promise<DownloadedFile>) | null {
  if (scope.kind === 'onboarding') return null; // an association being set up has no change requests
  return (signal, page) =>
    tenantChangeApi.viewAttachment(
      scope.kind === 'tenant' ? scope.tenantId : null,
      requestId,
      attachmentId,
      signal,
      page,
    );
}

const roundDate = (round: LegalVerificationView) =>
  round.verification.decidedAt ?? round.verification.submittedAt ?? round.verification.createdAt;

/** One line about a round: why the platform asked, or its answer. */
function roundNote(round: LegalVerificationView): string {
  const v = round.verification;
  if (v.decisionReason && v.status !== 'APPROVED') return v.decisionReason;
  if (v.kind === 'REVERIFICATION' && v.reason) return v.reason;
  return v.kind === 'INITIAL' ? 'Hồ sơ pháp lý khi tham gia nền tảng' : '—';
}

function LegalRoundsTable({
  rounds,
  selected,
  onOpen,
}: {
  rounds: LegalVerificationView[];
  selected: string | null;
  onOpen: (id: string) => void;
}) {
  if (rounds.length === 0)
    return (
      <p role="status" className="p-8 text-center text-fg-secondary">
        Chưa có lần xác minh nào.
      </p>
    );
  return (
    <DataTable<LegalVerificationView>
      caption="Các lần xác minh pháp lý"
      rows={rounds}
      rowKey={(round) => round.verification.verificationId}
      selectedRowKey={selected}
      onRowClick={(round) => onOpen(round.verification.verificationId)}
      columns={[
        {
          header: 'Lần xác minh',
          cell: (round) => (
            <div className="min-w-0">
              <button
                type="button"
                className="text-left font-medium text-fg hover:text-primary"
                onClick={() => onOpen(round.verification.verificationId)}
              >
                {legalTitle(round.verification.kind, round.selfSubmitted)}
              </button>
              <p className="text-xs text-fg-secondary">{formatDateTime(roundDate(round))}</p>
            </div>
          ),
        },
        {
          header: 'Trạng thái',
          cell: (round) => <StatusBadge {...legalBadge(round.verification)} />,
        },
        {
          header: 'Ghi chú',
          cell: (round) => (
            <span className="text-fg-secondary md:line-clamp-1">{roundNote(round)}</span>
          ),
        },
        {
          header: 'Giấy tờ',
          cell: (round) => (
            <span className="whitespace-nowrap text-fg-secondary tabular-nums">
              {round.documents.length} tệp
            </span>
          ),
        },
        {
          header: '',
          align: 'right',
          cell: () => (
            <span className="inline-grid size-9 place-items-center text-fg-muted">
              <Icon name="chevronRight" className="h-[18px] w-[18px]" />
            </span>
          ),
        },
      ]}
    />
  );
}

/** Everything about one round: what was asked, the platform's answer, its files and its steps. */
function LegalRoundSheet({
  round,
  scope,
  onClose,
}: {
  round: LegalVerificationView | null;
  scope: LegalScope;
  onClose: () => void;
}) {
  const v = round?.verification;
  const facts = (
    [
      ['Bắt đầu', v?.createdAt],
      ['Gửi duyệt', v?.submittedAt],
      ['Nền tảng xử lý', v?.decidedAt],
    ] as const
  ).flatMap(([label, at]) => (at ? [[label, formatDateTime(at) ?? '']] : [])) as [string, string][];
  const progress = v ? documentRequestStatus(legalDates(v)) : null;
  return (
    <SideSheet
      open={round !== null}
      onClose={onClose}
      eyebrow="Lần xác minh pháp lý"
      title={v ? legalTitle(v.kind, round.selfSubmitted) : ''}
      subtitle={
        v ? (
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge {...legalBadge(v)} />
            {progress ? (
              <span className={progress.late ? 'font-semibold text-danger' : undefined}>
                {progress.text}
              </span>
            ) : null}
          </span>
        ) : undefined
      }
    >
      {round && v ? (
        <div className="flex flex-col gap-6">
          {v.kind === 'REVERIFICATION' && v.reason && !round.selfSubmitted ? (
            <section className="flex flex-col gap-1">
              <h3 className="text-[12px] font-semibold! tracking-[0.06em] text-fg-muted uppercase">
                Nền tảng yêu cầu vì
              </h3>
              <p className="text-sm text-fg">{v.reason}</p>
            </section>
          ) : null}
          {v.decisionReason ? (
            <section className="flex flex-col gap-1">
              <h3 className="text-[12px] font-semibold! tracking-[0.06em] text-fg-muted uppercase">
                Phản hồi của nền tảng
              </h3>
              <p className="text-sm text-fg">{v.decisionReason}</p>
            </section>
          ) : null}
          <dl className="divide-y divide-border rounded-xl border border-border">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                <dt className="text-fg-secondary">{label}</dt>
                <dd className="font-medium text-fg">{value}</dd>
              </div>
            ))}
          </dl>
          <section className="flex flex-col gap-2">
            <h3 className="text-[12px] font-semibold! tracking-[0.06em] text-fg-muted uppercase">
              Giấy tờ trong lần này
            </h3>
            {round.documents.length === 0 ? (
              <p className="text-sm text-fg-secondary">Chưa có tệp nào.</p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {round.documents.map((doc) => (
                  <li key={doc.documentId} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-fg">{doc.documentTypeName}</p>
                      <p className="truncate text-xs text-fg-secondary" title={doc.fileName}>
                        {doc.fileName} · {size(doc.size)}
                        {doc.removedAt ? ' · Đã gỡ khỏi hồ sơ hiện tại' : ''}
                      </p>
                    </div>
                    <FilePreviewButton
                      compact
                      load={(signal, page) =>
                        legalApi.viewDocument(scope, doc.documentId, signal, page)
                      }
                      name={doc.fileName}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {round.history.length ? (
            <section className="flex flex-col gap-2">
              <h3 className="text-[12px] font-semibold! tracking-[0.06em] text-fg-muted uppercase">
                Diễn biến
              </h3>
              {v.dueAt ? (
                <p className="text-caption text-fg-secondary">
                  Hạn nộp của yêu cầu: {formatDateTime(v.dueAt)}
                </p>
              ) : null}
              <Timeline
                label="Diễn biến lần xác minh"
                entries={[...round.history].reverse().map((entry, index) => ({
                  id: `${entry.changedAt}-${index}`,
                  title: legalStepTitle(entry),
                  meta: formatDateTime(entry.changedAt),
                  description: entry.reason ?? undefined,
                }))}
              />
            </section>
          ) : null}
        </div>
      ) : null}
    </SideSheet>
  );
}

/**
 * The association's legal dossier: upload each document type, submit, read the platform's answer,
 * and see every document it has sent. Works while the association is being set up and once it
 * operates (reverification).
 */
export function LegalDossierPanel({
  scope,
  view,
  reload,
  canWrite,
  hideStanding = false,
}: {
  scope: LegalScope;
  view: AssociationLegalView;
  reload: () => void;
  canWrite: boolean;
  /** When the page already shows the standing and the next step (the setup progress). */
  hideStanding?: boolean;
}) {
  const action = useResourceAction(reload);
  const input = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<{ code: string; name: string } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const current = view.current;
  const status = current?.verification.status;
  // A new (or renewed) initial dossier starts with the first upload when nothing is open and nothing is approved.
  const startable = !view.verifiedAt && (!status || !isEditable(status)) && status !== 'SUBMITTED';
  const editable = canWrite && ((status !== undefined && isEditable(status)) || startable);
  // Files removed after review stay in the round history only.
  const openDocuments: LegalDocument[] = (
    current && status && (isEditable(status) || status === 'SUBMITTED') ? current.documents : []
  ).filter((doc) => !doc.removedAt);
  const missing = view.checklist.filter((item) => item.required && !item.uploaded);
  // The association declares its own tax ID with its first dossier; afterwards it changes only
  // through a change request.
  const declaresTaxId = current?.verification.kind === 'INITIAL';
  const [taxId, setTaxId] = useState(view.taxId ?? '');
  const taxValue = taxId.trim();
  const taxError = !declaresTaxId
    ? undefined
    : !taxValue
      ? 'Vui lòng nhập mã số thuế của hiệp hội.'
      : taxValue !== (view.taxId ?? '') && !issuableTaxId(taxValue)
        ? TAX_ID_RULE
        : undefined;
  const canSubmit =
    canWrite &&
    status !== undefined &&
    isEditable(status) &&
    missing.length === 0 &&
    openDocuments.length > 0 &&
    !taxError;

  // The association's own optional documents: it can stop them any time before the platform decides.
  const ownOpen =
    canWrite &&
    current?.selfSubmitted === true &&
    status !== undefined &&
    (isEditable(status) || status === 'SUBMITTED');
  const showChecklist = editable || ownOpen || openDocuments.length > 0;
  const rounds = [...(current ? [current] : []), ...view.previous]
    .filter(
      (round, index, all) =>
        all.findIndex(
          (other) => other.verification.verificationId === round.verification.verificationId,
        ) === index,
    )
    .sort((a, b) => b.verification.createdAt.localeCompare(a.verification.createdAt));
  const [listTab, setListTab] = useState<'rounds' | 'files'>(rounds.length ? 'rounds' : 'files');
  const [openRound, setOpenRound] = useState<string | null>(null);
  const shownRound =
    rounds.find((round) => round.verification.verificationId === openRound) ?? null;

  function choose(item: { code: string; name: string }) {
    setFileError(null);
    setTarget(item);
    input.current?.click();
  }

  const newFiles = (code: string) =>
    openDocuments.filter((doc) => doc.documentTypeCode === code).length;
  const roomFor = (code: string) =>
    Math.max(
      0,
      Math.min(MAX_FILES_PER_TYPE - newFiles(code), MAX_DOCUMENTS - openDocuments.length),
    );

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (picked.length === 0 || !target) return;
    // Both limits apply: 5 files of this type and 20 files in the whole dossier. Only the files kept are checked.
    const room = roomFor(target.code);
    const files = picked.slice(0, room);
    const refused = proofFileError(files, ACCEPTED, MAX_BYTES);
    if (refused) {
      setFileError(refused);
      return;
    }
    if (picked.length > room) {
      setFileError(
        fileCountMessage(
          files.length,
          'hồ sơ',
          `${MAX_DOCUMENTS} tệp, mỗi loại tối đa ${MAX_FILES_PER_TYPE} tệp`,
        ),
      );
    }
    let dossier: LegalDossierRef | null =
      current && status && isEditable(status) ? current.verification : null;
    let uploaded = 0;
    await action.execute(
      async () => {
        // Each upload advances the dossier version; send the files one after another, all to the same dossier.
        for (const file of files) {
          const next = await legalApi.upload(scope, dossier, target.code, file);
          uploaded += 1;
          const open = next.current?.verification;
          dossier =
            open && open.verificationId === next.savedVerificationId && isEditable(open.status)
              ? open
              : null;
          // Closed or replaced meanwhile: the other files must not start or join another dossier.
          if (!dossier && uploaded < files.length)
            throw new AppError({ category: 'conflict', status: 409, code: 'CONCURRENCY_CONFLICT' });
        }
      },
      { success: `Đã tải ${files.length} tệp cho ${target.name}.` },
    );
    if (uploaded > 0 && uploaded < files.length) {
      action.setFeedback(
        (shown) =>
          shown && {
            ...shown,
            message: `Đã tải ${uploaded}/${files.length} tệp. ${shown.message}`,
          },
      );
      // The files before the refused one are saved: show them and take the dossier's new version.
      reload();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <ActionFeedbackAlert feedback={action.feedback} />
      {hideStanding ? null : <LegalStanding view={view} />}
      <input
        ref={input}
        type="file"
        className="hidden"
        aria-label="Chọn tệp giấy tờ"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
        onChange={(event) => void upload(event)}
      />
      {fileError ? <Alert tone="danger">{fileError}</Alert> : null}
      {showChecklist ? (
        <Panel
          title={
            status === 'SUBMITTED'
              ? 'Giấy tờ đã gửi duyệt'
              : current?.selfSubmitted
                ? 'Giấy tờ đang tự bổ sung'
                : 'Giấy tờ cần nộp'
          }
          description={
            editable
              ? `PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp. Mỗi loại tối đa ${MAX_FILES_PER_TYPE} tệp, cả hồ sơ tối đa 20 tệp; có thể chọn nhiều tệp cùng lúc. Tệp đã gửi vẫn xóa hoặc thay được, nền tảng vẫn xem lại được trong lịch sử.`
              : undefined
          }
        >
          {view.checklist.length === 0 ? (
            <Alert tone="warning">
              Nền tảng chưa cấu hình loại giấy tờ cho hiệp hội. Liên hệ quản trị nền tảng.
            </Alert>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {view.checklist.map((item) => {
                const files = openDocuments.filter((doc) => doc.documentTypeCode === item.code);
                return (
                  <li key={item.code} className="flex flex-col gap-2 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="w-full min-w-0 font-medium sm:w-auto sm:flex-1">
                        {item.name}
                        {item.required ? (
                          <span className="ml-2 text-xs font-normal text-fg-secondary">
                            Bắt buộc
                          </span>
                        ) : null}
                      </p>
                      <StatusBadge
                        tone={item.uploaded ? 'success' : 'neutral'}
                        label={
                          newFiles(item.code) > 0
                            ? `Đã tải ${newFiles(item.code)}/${MAX_FILES_PER_TYPE} tệp`
                            : item.uploaded
                              ? 'Đã tải'
                              : 'Chưa tải'
                        }
                      />
                      {editable ? (
                        <Button
                          variant="outline"
                          className="ml-auto"
                          disabled={action.pending || roomFor(item.code) === 0}
                          onClick={() => choose(item)}
                        >
                          Tải tệp
                        </Button>
                      ) : null}
                    </div>
                    {item.description ? (
                      <p className="text-caption text-fg-secondary">{item.description}</p>
                    ) : null}
                    {files.map((doc) => (
                      <div key={doc.documentId} className="flex flex-wrap items-center gap-3 pl-1">
                        <span className="w-full min-w-0 text-body break-words sm:w-auto sm:flex-1">
                          {doc.fileName}{' '}
                          <span className="text-caption text-fg-secondary">
                            · {size(doc.size)} · {formatDateTime(doc.uploadedAt)}
                            {doc.submitted ? ' · Đã gửi' : ''}
                          </span>
                        </span>
                        <FilePreviewButton
                          load={(signal, page) =>
                            legalApi.viewDocument(scope, doc.documentId, signal, page)
                          }
                          name={doc.fileName}
                        />
                        {editable && current ? (
                          <Button
                            variant="ghost"
                            disabled={action.pending}
                            onClick={() =>
                              void action.execute(
                                () =>
                                  legalApi.remove(
                                    scope,
                                    doc.documentId,
                                    current.verification.version,
                                  ),
                                {
                                  success: doc.submitted
                                    ? 'Đã gỡ tệp khỏi hồ sơ; nền tảng vẫn xem được trong lịch sử.'
                                    : 'Đã xóa tệp.',
                                },
                              )
                            }
                          >
                            Xóa
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </li>
                );
              })}
            </ul>
          )}
          {editable && current && status && isEditable(status) && declaresTaxId ? (
            <TextField
              className="mt-3 max-w-sm"
              label="Mã số thuế của hiệp hội"
              required
              maxLength={14}
              inputMode="numeric"
              value={taxId}
              onChange={(event) => setTaxId(event.target.value)}
              error={taxValue ? taxError : undefined}
              hint="10 chữ số, hoặc 13 chữ số dạng 0123456787-001. Nền tảng đối chiếu với dữ liệu của cơ quan thuế."
            />
          ) : view.taxId ? (
            <p className="mt-3 text-caption text-fg-secondary">
              Mã số thuế: <span className="font-medium text-fg">{view.taxId}</span>
            </p>
          ) : null}
          {(editable && current && status && isEditable(status)) || ownOpen ? (
            <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
              {missing.length > 0 ? (
                <p className="text-caption text-fg-secondary">
                  Còn thiếu giấy tờ bắt buộc: {missing.map((item) => item.name).join(', ')}.
                </p>
              ) : null}
              {ownOpen ? (
                <Button
                  variant="ghost"
                  disabled={action.pending}
                  onClick={() => setCancelling(true)}
                >
                  Hủy bổ sung
                </Button>
              ) : null}
              {editable && current && status && isEditable(status) ? (
                <Button
                  loading={action.pending}
                  disabled={!canSubmit}
                  onClick={() =>
                    void action.execute(
                      () =>
                        legalApi.submit(
                          scope,
                          current.verification,
                          declaresTaxId ? taxValue : null,
                        ),
                      {
                        success: 'Đã gửi hồ sơ pháp lý cho nền tảng duyệt.',
                      },
                    )
                  }
                >
                  Gửi hồ sơ
                </Button>
              ) : null}
            </div>
          ) : null}
        </Panel>
      ) : null}
      {scope.kind === 'tenant' && view.verifiedAt && view.documents ? (
        <LegalDocumentTable
          scope={scope}
          view={view}
          canWrite={canWrite}
          busy={action.pending}
          onAdd={choose}
        />
      ) : null}
      <ConfirmDialog
        open={cancelling && ownOpen}
        title="Hủy bổ sung giấy tờ?"
        description="Hồ sơ đang mở được đóng. Giấy tờ đã duyệt trước đó vẫn có hiệu lực; tệp đã tải vẫn xem được trong lịch sử. Hiệp hội có thể bổ sung lại bất cứ lúc nào."
        confirmLabel="Hủy bổ sung"
        cancelLabel="Giữ lại"
        busy={action.pending}
        onCancel={() => setCancelling(false)}
        onConfirm={() => {
          if (!current) return;
          void action
            .execute(() => legalApi.cancelOwn(scope, current.verification), {
              success: 'Đã hủy hồ sơ tự bổ sung giấy tờ.',
            })
            .then(() => setCancelling(false));
        }}
      />
      <ListPanel label="Lịch sử hồ sơ pháp lý">
        <FilterTabs
          label="Xem"
          value={listTab}
          options={[
            ['rounds', `Các lần xác minh · ${rounds.length}`],
            ['files', `Tất cả giấy tờ đã nộp · ${view.submittedDocuments.length}`],
          ]}
          onChange={(value) => setListTab(value as 'rounds' | 'files')}
        />
        {listTab === 'rounds' ? (
          <LegalRoundsTable rounds={rounds} selected={openRound} onOpen={setOpenRound} />
        ) : view.submittedDocuments.length === 0 ? (
          <p className="p-8 text-center text-body text-fg-secondary">
            Hiệp hội chưa nộp giấy tờ nào.
          </p>
        ) : (
          <SubmittedDocumentsTable view={view} scope={scope} />
        )}
      </ListPanel>
      <LegalRoundSheet round={shownRound} scope={scope} onClose={() => setOpenRound(null)} />
    </div>
  );
}
