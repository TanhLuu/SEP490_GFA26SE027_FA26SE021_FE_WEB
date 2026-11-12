import { useRef, useState, type ChangeEvent } from 'react';
import type { DownloadedFile } from '@/core/api';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { Alert, Button, DataTable, Panel, StatusBadge, Timeline } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { legalApi } from '../api/legalApi';
import {
  isEditable,
  legalKind,
  legalStatus,
  submittedSource,
  type AssociationLegalView,
  type LegalChecklistItem,
  type LegalDocument,
  type LegalScope,
  type SubmittedDocument,
} from '../model/legalVerification';
import { tenantChangeApi } from '../api/tenantChangeApi';
import { useResourceAction } from '../model/useResourceAction';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';

const ACCEPTED = ['application/pdf', 'image/png', 'image/jpeg'];
const MAX_BYTES = 5 * 1024 * 1024;

const size = (bytes: number) =>
  bytes >= 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Verified / reverification state of the association, shown above the dossier. */
export function LegalStanding({ view }: { view: AssociationLegalView }) {
  const current = view.current;
  const open = current && isEditable(current.verification.status);
  return (
    <div className="flex flex-col gap-3">
      {view.verifiedAt ? (
        <Alert tone="success" title="Đã xác minh pháp lý">
          Nền tảng đã duyệt hồ sơ pháp lý của hiệp hội ngày {formatDateTime(view.verifiedAt)}.
        </Alert>
      ) : (
        <Alert tone="warning" title="Chưa xác minh pháp lý">
          Hiệp hội cần nộp hồ sơ pháp lý và được nền tảng duyệt trước khi chọn gói và thanh toán.
        </Alert>
      )}
      {current?.verification.kind === 'REVERIFICATION' && open ? (
        <Alert tone={current.overdue ? 'danger' : 'warning'} title="Nền tảng yêu cầu xác minh lại">
          {current.verification.reason}
          {current.verification.dueAt
            ? ` Hạn nộp: ${formatDateTime(current.verification.dueAt)}.`
            : ''}
          {current.verification.severity === 'SUSPEND'
            ? ' Quá hạn, hiệp hội có thể bị tạm đình chỉ cho tới khi hồ sơ được duyệt.'
            : ''}
        </Alert>
      ) : null}
      {current &&
      current.verification.decisionReason &&
      current.verification.status !== 'APPROVED' ? (
        <Alert
          tone={current.verification.status === 'REJECTED' ? 'danger' : 'warning'}
          title={
            current.verification.status === 'REJECTED'
              ? 'Hồ sơ bị từ chối'
              : current.verification.status === 'CANCELLED'
                ? 'Yêu cầu đã hủy'
                : 'Nền tảng yêu cầu bổ sung'
          }
        >
          {current.verification.decisionReason}
        </Alert>
      ) : null}
    </div>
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
      : (signal: AbortSignal) => legalApi.viewDocument(scope, row.fileId, signal);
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
              </p>
            </div>
          ),
        },
        {
          header: 'Nộp trong',
          hideOnMobile: true,
          cell: (row) => submittedSource[row.source],
        },
        {
          header: 'Thời điểm',
          hideOnMobile: true,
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
): ((signal: AbortSignal) => Promise<DownloadedFile>) | null {
  if (scope.kind === 'onboarding') return null; // an association being set up has no change requests
  return (signal) =>
    tenantChangeApi.viewAttachment(
      scope.kind === 'tenant' ? scope.tenantId : null,
      requestId,
      attachmentId,
      signal,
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
}: {
  scope: LegalScope;
  view: AssociationLegalView;
  reload: () => void;
  canWrite: boolean;
}) {
  const action = useResourceAction(reload);
  const input = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<LegalChecklistItem | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const current = view.current;
  const status = current?.verification.status;
  // A new (or renewed) initial dossier starts with the first upload when nothing is open and nothing is approved.
  const startable = !view.verifiedAt && (!status || !isEditable(status)) && status !== 'SUBMITTED';
  const editable = canWrite && ((status !== undefined && isEditable(status)) || startable);
  const openDocuments: LegalDocument[] =
    current && status && isEditable(status)
      ? current.documents
      : status === 'SUBMITTED'
        ? (current?.documents ?? [])
        : [];
  const missing = view.checklist.filter((item) => item.required && !item.uploaded);
  const canSubmit =
    canWrite &&
    status !== undefined &&
    isEditable(status) &&
    missing.length === 0 &&
    openDocuments.length > 0;

  function choose(item: LegalChecklistItem) {
    setFileError(null);
    setTarget(item);
    input.current?.click();
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !target) return;
    if (!ACCEPTED.includes(file.type) || file.size > MAX_BYTES) {
      setFileError('Chỉ nhận PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp.');
      return;
    }
    const version = current && status && isEditable(status) ? current.verification.version : null;
    await action.execute(() => legalApi.upload(scope, version, target.code, file), {
      success: `Đã tải lên ${target.name}.`,
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <ActionFeedbackAlert feedback={action.feedback} />
      <LegalStanding view={view} />
      {current && status ? (
        <Panel
          title={legalKind[current.verification.kind]}
          actions={<StatusBadge {...legalStatus[status]} />}
        >
          {status === 'SUBMITTED' ? (
            <Alert tone="info">
              Hồ sơ đã gửi lúc{' '}
              {current.verification.submittedAt
                ? formatDateTime(current.verification.submittedAt)
                : ''}
              . Nền tảng sẽ duyệt hoặc yêu cầu bổ sung; bạn sẽ nhận thông báo.
            </Alert>
          ) : null}
        </Panel>
      ) : null}
      {editable || openDocuments.length > 0 ? (
        <Panel
          title="Giấy tờ cần nộp"
          description="PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp. Mỗi loại có thể tải nhiều tệp."
        >
          <input
            ref={input}
            type="file"
            className="hidden"
            aria-label="Chọn tệp giấy tờ"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            onChange={(event) => void upload(event)}
          />
          {fileError ? <Alert tone="danger">{fileError}</Alert> : null}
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
                      <p className="min-w-0 flex-1 font-medium">{item.name}</p>
                      {item.required ? <StatusBadge tone="info" label="Bắt buộc" /> : null}
                      <StatusBadge
                        tone={item.uploaded ? 'success' : 'neutral'}
                        label={item.uploaded ? 'Đã tải' : 'Chưa tải'}
                      />
                      {editable ? (
                        <Button
                          variant="outline"
                          disabled={action.pending}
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
                        <span className="min-w-0 flex-1 truncate text-body">
                          {doc.fileName}{' '}
                          <span className="text-caption text-fg-secondary">
                            · {size(doc.size)} · {formatDateTime(doc.uploadedAt)}
                            {doc.submitted ? ' · Đã gửi' : ''}
                          </span>
                        </span>
                        <FilePreviewButton
                          load={(signal) => legalApi.viewDocument(scope, doc.documentId, signal)}
                          name={doc.fileName}
                        />
                        {editable && !doc.submitted && current ? (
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
                                { success: 'Đã xóa tệp.' },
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
          {editable && current && status && isEditable(status) ? (
            <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
              {missing.length > 0 ? (
                <p className="text-caption text-fg-secondary">
                  Còn thiếu: {missing.map((item) => item.name).join(', ')}
                </p>
              ) : null}
              <Button
                loading={action.pending}
                disabled={!canSubmit}
                onClick={() =>
                  void action.execute(() => legalApi.submit(scope, current.verification.version), {
                    success: 'Đã gửi hồ sơ pháp lý cho nền tảng duyệt.',
                  })
                }
              >
                Gửi hồ sơ
              </Button>
            </div>
          ) : null}
        </Panel>
      ) : null}
      {current && current.history.length > 0 ? (
        <Panel title="Lịch sử hồ sơ">
          <Timeline
            label="Lịch sử hồ sơ pháp lý"
            entries={[...current.history].reverse().map((entry, index) => ({
              id: `${entry.changedAt}-${index}`,
              title: legalStatus[entry.toStatus].label,
              meta: formatDateTime(entry.changedAt),
              description: entry.reason ?? undefined,
            }))}
          />
        </Panel>
      ) : null}
      <Panel
        title="Giấy tờ đã nộp"
        description="Tất cả giấy tờ hiệp hội đã gửi: hồ sơ pháp lý, xác minh lại và yêu cầu thay đổi hồ sơ."
      >
        <SubmittedDocumentsTable view={view} scope={scope} />
      </Panel>
    </div>
  );
}
