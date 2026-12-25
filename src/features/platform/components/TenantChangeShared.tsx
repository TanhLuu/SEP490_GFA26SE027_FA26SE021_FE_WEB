import { useCallback } from 'react';
import { FilePreviewButton } from '@/shared/ui/FilePreview';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, ErrorBlock, LoadingBlock } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { tenantChangeApi } from '../api/tenantChangeApi';
import {
  proposedFields,
  tenantHistoryFieldLabels,
  type TenantChangeAttachment,
  type TenantChangeRequestView,
  type TenantProfileChange,
} from '../model/tenantChangeRequests';

const shown = (value: string | null | undefined) => (value?.trim() ? value : 'Không có');

/** What one history entry says; long text and stored image names are not shown. */
function changeText({ field, oldValue, newValue }: TenantProfileChange): string {
  if (field === 'DESCRIPTION') return 'Nội dung giới thiệu đã được cập nhật.';
  if (field === 'LOGO') return newValue ? 'Đã đổi logo.' : 'Đã xóa logo.';
  if (field === 'FAVICON')
    return newValue ? 'Đã đổi biểu tượng trang.' : 'Đã xóa biểu tượng trang.';
  return `${shown(oldValue)} → ${shown(newValue)}`;
}

/** Current → proposed values of one request. */
export function TenantProposalTable({ view }: { view: TenantChangeRequestView }) {
  const fields = proposedFields(view.request);
  if (fields.length === 0) return null;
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
          {fields.map((field) => (
            <tr key={field.key}>
              <td className="py-2 pr-4 font-medium">{field.label}</td>
              <td className="py-2 pr-4 text-fg-secondary">{shown(view.current[field.key])}</td>
              <td className="py-2 font-semibold">{shown(view.request[field.proposed])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const size = (bytes: number) =>
  bytes >= 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Evidence files; `tenantId` null means the platform's view route. */
export function TenantAttachmentList({
  tenantId,
  view,
  onRemove,
  busy,
}: {
  tenantId: string | null;
  view: TenantChangeRequestView;
  onRemove?: (attachment: TenantChangeAttachment) => void;
  busy?: boolean;
}) {
  // The association sees the files currently in its request; the platform also sees removed ones as history.
  const files = view.attachments.filter((file) => tenantId === null || !file.removedAt);
  if (files.length === 0) {
    return <p className="text-body text-fg-secondary">Chưa có tệp đính kèm.</p>;
  }
  return (
    <ul className="divide-y divide-border rounded-md border border-border">
      {files.map((file) => (
        <li key={file.attachmentId} className="flex flex-wrap items-center gap-3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{file.fileName}</p>
            <p className="text-caption text-fg-secondary">
              {file.documentTypeName ? `${file.documentTypeName} · ` : ''}
              {size(file.size)} · {formatDateTime(file.createdAt)}
              {file.submitted ? ' · Đã gửi cho nền tảng' : ''}
              {file.removedAt ? ' · Đã gỡ khỏi yêu cầu' : ''}
            </p>
          </div>
          <FilePreviewButton
            load={(signal, page) =>
              tenantChangeApi.viewAttachment(
                tenantId,
                view.request.requestId,
                file.attachmentId,
                signal,
                page,
              )
            }
            name={file.fileName}
          />
          {onRemove && !file.removedAt ? (
            <Button variant="ghost" disabled={busy} onClick={() => onRemove(file)}>
              Xóa
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Append-only history of the association's values (both free edits and approved changes). */
export function TenantProfileHistory({ tenantId, admin }: { tenantId: string; admin: boolean }) {
  const loader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.profileChanges(tenantId, admin, signal),
    [tenantId, admin],
  );
  const history = useAsyncResource(loader);
  if (history.status === 'error' && !history.data) {
    return <ErrorBlock error={history.error} onRetry={history.reload} />;
  }
  if (!history.data) return <LoadingBlock />;
  if (history.data.length === 0) {
    return <p className="text-body text-fg-secondary">Chưa có thay đổi nào được ghi nhận.</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {history.data.map((change) => (
        <li key={change.changeId} className="py-3 text-body">
          <p className="font-medium">
            {tenantHistoryFieldLabels[change.field] ?? change.field}
            <span className="text-caption font-normal text-fg-secondary">
              {' '}
              · {formatDateTime(change.changedAt)} ·{' '}
              {change.source === 'REQUEST_APPROVED'
                ? 'Đã được nền tảng duyệt'
                : 'Hiệp hội tự cập nhật'}
            </span>
          </p>
          <p className="text-caption break-words text-fg-secondary">{changeText(change)}</p>
        </li>
      ))}
    </ul>
  );
}
