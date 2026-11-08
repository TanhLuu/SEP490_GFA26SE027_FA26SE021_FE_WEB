import { useRef, useState, type ChangeEvent } from 'react';
import {
  TenantAttachmentList,
  TenantProposalTable,
  tenantChangeApi,
  tenantChangeStatus,
  type AssociationDocumentType,
  type TenantChangeRequestView,
} from '@/features/platform';

import { Alert, Button, ConfirmDialog, SelectField, StatusBadge } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';

import { ACCEPTED, MAX_BYTES, typeOptions } from '../model/tenantChangeFiles';

export function OpenRequestCard({
  tenantId,
  view,
  canEdit,
  busy,
  onEdit,
  run,
  types,
}: {
  tenantId: string;
  view: TenantChangeRequestView;
  canEdit: boolean;
  busy: boolean;
  onEdit: () => void;
  types: readonly AssociationDocumentType[];
  run: (task: () => Promise<unknown>, success: string) => Promise<boolean>;
}) {
  const { request } = view;
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [documentType, setDocumentType] = useState('');
  const drafting = request.status === 'AWAITING_TENANT';

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!documentType) {
      setFileError('Chọn loại giấy tờ trước khi đính kèm tệp.');
      return;
    }
    if (!ACCEPTED.includes(file.type) || file.size > MAX_BYTES) {
      setFileError('Chỉ nhận PDF, PNG hoặc JPEG, tối đa 5 MB mỗi tệp.');
      return;
    }
    setFileError(null);
    await run(
      () =>
        tenantChangeApi.upload(tenantId, request.requestId, request.version, file, documentType),
      'Đã đính kèm tệp.',
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">Yêu cầu thay đổi đang mở</p>
          <StatusBadge {...tenantChangeStatus[request.status]} />
        </div>
        <p className="text-caption text-fg-secondary">
          Tạo lúc {formatDateTime(request.createdAt)}
          {request.submittedAt ? ` · Gửi lúc ${formatDateTime(request.submittedAt)}` : ''}
        </p>
      </div>
      {drafting && !request.decisionReason ? (
        <Alert tone="warning" title="Yêu cầu chưa được gửi">
          Super Admin chỉ thấy và duyệt yêu cầu sau khi bạn bấm “Gửi duyệt”.
        </Alert>
      ) : null}
      {drafting && request.decisionReason ? (
        <Alert tone="warning" title="Nền tảng yêu cầu bổ sung">
          {request.decisionReason}
        </Alert>
      ) : null}
      {request.status === 'SUBMITTED' ? (
        <Alert tone="info">
          Yêu cầu đang chờ Super Admin duyệt. Thông tin hiệp hội giữ nguyên cho tới khi được duyệt.
          Trước khi được duyệt, bạn vẫn có thể rút lại để sửa hoặc hủy yêu cầu.
        </Alert>
      ) : null}
      <TenantProposalTable view={view} />
      <div>
        <p className="mb-1 text-caption font-medium text-fg-secondary">Lý do</p>
        <p className="text-body whitespace-pre-line">{request.reason}</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-caption font-medium text-fg-secondary">Tệp chứng minh</p>
        <TenantAttachmentList
          tenantId={tenantId}
          view={view}
          busy={busy}
          onRemove={
            canEdit && drafting
              ? (file) =>
                  void run(
                    () =>
                      tenantChangeApi.removeAttachment(
                        tenantId,
                        request.requestId,
                        file.attachmentId,
                        request.version,
                      ),
                    'Đã xóa tệp.',
                  )
              : undefined
          }
        />
        {fileError ? <Alert tone="danger">{fileError}</Alert> : null}
      </div>
      {canEdit && drafting ? (
        <div className="flex flex-wrap items-end justify-end gap-2">
          <SelectField
            label="Loại giấy tờ của tệp"
            value={documentType}
            options={typeOptions(types)}
            onChange={(event) => setDocumentType(event.target.value)}
          />
          <input
            ref={fileInput}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            className="hidden"
            aria-label="Chọn tệp chứng minh"
            onChange={(event) => void upload(event)}
          />
          <Button variant="outline" disabled={busy} onClick={() => setConfirmCancel(true)}>
            Hủy yêu cầu
          </Button>
          <Button
            variant="outline"
            disabled={busy || view.attachments.length >= 5 || !documentType}
            onClick={() => fileInput.current?.click()}
          >
            Đính kèm tệp
          </Button>
          <Button variant="secondary" disabled={busy} onClick={onEdit}>
            Sửa yêu cầu
          </Button>
          <Button
            loading={busy}
            onClick={() =>
              void run(
                () =>
                  tenantChangeApi.transition(
                    tenantId,
                    request.requestId,
                    'submit',
                    request.version,
                  ),
                'Đã gửi yêu cầu cho Super Admin duyệt.',
              )
            }
          >
            Gửi duyệt
          </Button>
        </div>
      ) : null}
      {canEdit && request.status === 'SUBMITTED' ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={() => setConfirmCancel(true)}>
            Hủy yêu cầu
          </Button>
          <Button
            variant="secondary"
            loading={busy}
            onClick={() =>
              void run(
                () =>
                  tenantChangeApi.transition(
                    tenantId,
                    request.requestId,
                    'recall',
                    request.version,
                  ),
                'Đã rút yêu cầu về để sửa. Sửa xong hãy bấm “Gửi duyệt” lại.',
              )
            }
          >
            Rút lại để sửa
          </Button>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirmCancel}
        title="Hủy yêu cầu thay đổi?"
        description="Yêu cầu và các tệp đính kèm được giữ lại trong lịch sử nhưng không còn được xét duyệt."
        confirmLabel="Hủy yêu cầu"
        confirmVariant="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() =>
          void run(
            () =>
              tenantChangeApi.transition(tenantId, request.requestId, 'cancel', request.version),
            'Đã hủy yêu cầu thay đổi.',
          ).then(() => setConfirmCancel(false))
        }
      />
    </div>
  );
}
