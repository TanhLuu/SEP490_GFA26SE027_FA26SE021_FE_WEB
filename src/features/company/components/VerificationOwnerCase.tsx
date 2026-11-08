import { useState } from 'react';
import type { RequestContext } from '@/core/api';

import { rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, ConfirmDialog, FormDialog, StatusBadge } from '@/shared/ui';
import { RecordPanel } from '@/shared/ui/RecordView';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { ownerVerificationApi } from '../api/companyApi';

import {
  formatDate,
  formatDay,
  isOpen,
  kindLabels,
  statusLabels,
  statusTones,
  uploadTypes,
  verifiedFields,
  type VerificationKind,
  type VerificationStatus,
} from '../model/verification';
import { DocumentUpload } from './DocumentFiles';

import { ChangeRequestForm } from './VerificationChangeRequestForm';
import { caseOf } from '../model/verificationCase';

/** One case: what it asks for, its documents, its timeline and the owner's actions. */
export function OwnerCaseCard({
  view,
  company,
  companyId,
  busy,
  mutate,
  reload,
}: {
  view: Row;
  company: Row;
  companyId: string;
  busy: boolean;
  mutate: (operation: (context: RequestContext) => Promise<unknown>) => Promise<unknown>;
  reload: () => void;
}) {
  const item = caseOf(view);
  const caseId = text(item, 'caseId');
  const kind = text(item, 'kind') as VerificationKind;
  const status = text(item, 'status') as VerificationStatus;
  const awaiting = status === 'AWAITING_OWNER';
  const [editing, setEditing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const proposals = verifiedFields.filter((f) => text(item, f.proposed));
  const documents = rows(view.documents);
  return (
    <RecordPanel
      title={
        <span className="flex flex-wrap items-center gap-3">
          <span>{kindLabels[kind]}</span>
          <StatusBadge label={statusLabels[status]} tone={statusTones[status]} />
          {view.overdue === true ? <StatusBadge label="Quá hạn nộp" tone="danger" /> : null}
        </span>
      }
    >
      <div className="space-y-5">
        {awaiting && kind === 'CHANGE_REQUEST' ? (
          <Alert tone="warning" title="Yêu cầu chưa được gửi">
            Quản trị nền tảng chỉ thấy và duyệt yêu cầu sau khi bạn bấm “Gửi duyệt”. Bổ sung giấy tờ
            bên dưới nếu cần.
          </Alert>
        ) : null}
        {status === 'SUBMITTED' || status === 'UNDER_REVIEW' ? (
          <Alert tone="info">
            Đã gửi. Quản trị nền tảng đang xem xét yêu cầu này.
            {kind === 'CHANGE_REQUEST'
              ? ' Trước khi được duyệt, bạn vẫn có thể rút lại để sửa hoặc hủy yêu cầu.'
              : ''}
          </Alert>
        ) : null}
        {kind === 'REVERIFICATION' ? (
          <Alert tone="warning" title="Nội dung từ quản trị nền tảng">
            {text(item, 'decisionReason') || text(item, 'reason')}
            {item.dueAt ? ` Hạn nộp: ${formatDate(item.dueAt)}.` : ''}
          </Alert>
        ) : (
          <>
            <p className="text-body">
              <span className="font-semibold">Lý do:</span> {text(item, 'reason')}
            </p>
            {text(item, 'decisionReason') ? (
              <Alert
                tone={status === 'REJECTED' ? 'danger' : 'warning'}
                title="Phản hồi của quản trị nền tảng"
              >
                {text(item, 'decisionReason')}
              </Alert>
            ) : null}
            <ProposalTable proposals={proposals} item={item} current={company} />
          </>
        )}
        {kind === 'REVERIFICATION' ? (
          <div>
            <p className="mb-2 font-semibold">Giấy tờ được yêu cầu</p>
            <ul className="list-disc space-y-1 pl-5 text-body">
              {rows(view.requestedDocuments).map((doc) => (
                <li key={text(doc, 'code')}>{text(doc, 'name')}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div>
          <p className="mb-2 font-semibold">Giấy tờ đã tải lên</p>
          {documents.length === 0 ? (
            <p className="text-body text-fg-secondary">Chưa có giấy tờ.</p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {documents.map((doc) => (
                <li
                  key={text(doc, 'documentId')}
                  className="flex items-center justify-between gap-3 p-3"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{text(doc, 'fileName')}</span>
                    <span className="text-caption text-fg-secondary">
                      {text(doc, 'documentTypeName')} · {formatDate(doc.uploadedAt)}
                      {doc.submitted === true ? ' · Đã nộp' : ''}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <FilePreviewButton
                      load={(signal) =>
                        ownerVerificationApi.viewDocument(
                          companyId,
                          caseId,
                          text(doc, 'documentId'),
                          signal,
                        )
                      }
                      name={text(doc, 'fileName')}
                    />
                    {awaiting && doc.submitted !== true ? (
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          void mutate((context) =>
                            ownerVerificationApi.deleteDocument(
                              companyId,
                              caseId,
                              text(doc, 'documentId'),
                              version(item),
                              context,
                            ),
                          )
                        }
                      >
                        Xóa
                      </Button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {awaiting ? (
          <DocumentUpload
            upload={(form, signal) =>
              ownerVerificationApi.uploadDocument(companyId, caseId, form, {
                signal,
                replayOnUnauthorized: false,
              })
            }
            version={version(item)}
            catalogTypes={uploadTypes(view)}
            documentCount={documents.length}
            uploadedTypes={documents
              .filter((doc) => doc.submitted !== true)
              .map((doc) => text(doc, 'documentType'))}
            disabled={busy}
            onUploaded={reload}
          />
        ) : null}
        <div className="flex flex-wrap gap-3 border-t border-border pt-4">
          {awaiting ? (
            <Button
              disabled={busy}
              onClick={() =>
                void mutate((context) =>
                  ownerVerificationApi.act(companyId, caseId, 'submit', version(item), context),
                )
              }
            >
              {kind === 'CHANGE_REQUEST'
                ? item.submittedAt
                  ? 'Gửi duyệt lại'
                  : 'Gửi duyệt'
                : item.submittedAt
                  ? 'Nộp lại hồ sơ'
                  : 'Nộp hồ sơ'}
            </Button>
          ) : null}
          {awaiting && kind === 'CHANGE_REQUEST' ? (
            <Button variant="outline" disabled={busy} onClick={() => setEditing(true)}>
              Sửa yêu cầu
            </Button>
          ) : null}
          {kind === 'CHANGE_REQUEST' && (status === 'SUBMITTED' || status === 'UNDER_REVIEW') ? (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void mutate((context) =>
                  ownerVerificationApi.act(companyId, caseId, 'recall', version(item), context),
                )
              }
            >
              Rút lại để sửa
            </Button>
          ) : null}
          {kind === 'CHANGE_REQUEST' && isOpen(status) ? (
            <Button variant="danger" disabled={busy} onClick={() => setConfirmCancel(true)}>
              Hủy yêu cầu
            </Button>
          ) : null}
        </div>
        <ConfirmDialog
          open={confirmCancel}
          title="Hủy yêu cầu thay đổi?"
          description="Yêu cầu không còn được xét duyệt; thông tin doanh nghiệp giữ nguyên. Yêu cầu và giấy tờ vẫn được lưu trong lịch sử."
          confirmLabel="Hủy yêu cầu"
          confirmVariant="danger"
          busy={busy}
          onCancel={() => setConfirmCancel(false)}
          onConfirm={() =>
            void mutate((context) =>
              ownerVerificationApi.act(companyId, caseId, 'cancel', version(item), context),
            ).then(() => setConfirmCancel(false))
          }
        />
        <CaseTimeline history={rows(view.history)} />
      </div>
      <FormDialog
        open={editing}
        title="Sửa yêu cầu thay đổi"
        busy={busy}
        onClose={() => setEditing(false)}
      >
        <ChangeRequestForm
          company={company}
          initial={item}
          busy={busy}
          onSave={async (values) => {
            await mutate((context) =>
              ownerVerificationApi.updateChangeRequest(
                companyId,
                caseId,
                values,
                version(item),
                context,
              ),
            );
            setEditing(false);
          }}
        />
      </FormDialog>
    </RecordPanel>
  );
}

export function ProposalTable({
  proposals,
  item,
  current,
}: {
  proposals: readonly (typeof verifiedFields)[number][];
  item: Row;
  current: Row;
}) {
  if (proposals.length === 0) return null;
  const show = (key: string, value: string) =>
    key === 'foundedDate' ? formatDay(value) : value || 'Không có';
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-body">
        <thead className="text-caption text-fg-secondary">
          <tr>
            <th className="py-2 pr-4 font-medium">Thông tin</th>
            <th className="py-2 pr-4 font-medium">Hiện tại</th>
            <th className="py-2 font-medium">Đề nghị</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {proposals.map((f) => (
            <tr key={f.key}>
              <td className="py-2 pr-4 font-medium">{f.label}</td>
              <td className="py-2 pr-4 text-fg-secondary">{show(f.key, text(current, f.key))}</td>
              <td className="py-2 font-semibold">{show(f.key, text(item, f.proposed))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CaseTimeline({ history }: { history: Row[] }) {
  if (history.length === 0) return null;
  return (
    <div>
      <p className="mb-2 font-semibold">Diễn biến</p>
      <ol className="space-y-2 border-l border-border pl-4">
        {history.map((entry) => (
          <li key={text(entry, 'historyId')} className="text-body">
            <span className="font-medium">
              {statusLabels[text(entry, 'toStatus') as VerificationStatus]}
            </span>
            <span className="text-caption text-fg-secondary"> · {formatDate(entry.changedAt)}</span>
            {text(entry, 'reason') ? (
              <p className="whitespace-pre-wrap text-caption text-fg-secondary">
                {text(entry, 'reason')}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
