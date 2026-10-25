import { useCallback, useRef, useState } from 'react';
import { apiRequest, apiDownload } from '@/core/api';
import { normalizeError, getErrorMessage } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  Panel,
  TextAreaField,
  SelectField,
  ErrorBlock,
  LoadingBlock,
  Pagination,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { SupportRequest } from '../model/contracts';

interface Attachment {
  attachmentId: string;
  fileName: string;
  contentType: string;
}
interface Message {
  messageId: string;
  authorRole: 'AA' | 'BUSINESS' | 'SA' | 'SYSTEM';
  kind: string;
  body: string;
  createdAt: string;
  attachments: Attachment[];
}
interface MessagePage {
  items: Message[];
  total: number;
  page: number;
  pageSize: number;
}

export function SupportConversation({
  data,
  tenantId,
  companyId,
  inboxTenantId,
  onChange,
  onRefresh,
  canWrite = true,
}: {
  data: SupportRequest;
  tenantId?: string;
  /** Business owner channel: the requester is this company instead of an association. */
  companyId?: string;
  inboxTenantId?: string;
  onChange: (value: SupportRequest) => void;
  onRefresh: () => void;
  canWrite?: boolean;
}) {
  const scope = inboxTenantId
    ? `tenants/${encodeURIComponent(inboxTenantId)}`
    : tenantId
      ? `tenants/${encodeURIComponent(tenantId)}`
      : companyId
        ? `companies/${encodeURIComponent(companyId)}`
        : 'admin';
  const base = `/platform-tenant/api/${scope}/${inboxTenantId ? 'support-inbox' : 'support-requests'}/${encodeURIComponent(data.supportRequestId)}`;
  // The requester side (association or business) confirms or reopens; the platform side answers and resolves.
  const requester = !inboxTenantId && Boolean(tenantId || companyId);
  const requesterName = companyId || data.requesterCompanyId ? 'Doanh nghiệp' : 'Hiệp hội';
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      apiRequest<MessagePage>(`${base}/messages`, {
        authenticated: true,
        query: { page, pageSize: 20 },
        signal,
      }),
    [base, page],
  );
  const messages = useAsyncResource(loader);
  const [body, setBody] = useState('');
  const [action, setAction] = useState('messages');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const requestKey = useRef({ id: crypto.randomUUID(), fingerprint: '' });
  const [uncertain, setUncertain] = useState(false);
  const pendingAction = useRef<string | null>(null);
  const terminal = ['CLOSED', 'CANCELLED'].includes(data.status);
  const canCompose = canWrite && !terminal && !(data.status === 'RESOLVED' && !requester);
  const selectedAction =
    !requester && data.status !== 'IN_PROGRESS' && !uncertain ? 'messages' : action;

  async function send(nextAction: string) {
    if (sending.current || !canWrite) return;
    if (uncertain && pendingAction.current) nextAction = pendingAction.current;
    const content =
      nextAction === 'start'
        ? 'Hiệp hội đã tiếp nhận yêu cầu.'
        : nextAction === 'confirm'
          ? `${requesterName} xác nhận vấn đề đã được giải quyết.`
          : body.trim();
    if (!content) {
      setError('Vui lòng nhập nội dung phản hồi hoặc kết quả xử lý.');
      return;
    }
    const fingerprint = JSON.stringify([nextAction, content, files.map((x) => x.attachmentId)]);
    if (requestKey.current.fingerprint !== fingerprint)
      requestKey.current = { id: crypto.randomUUID(), fingerprint };
    sending.current = true;
    pendingAction.current = nextAction;
    setBusy(true);
    setError(null);
    try {
      const result = await apiRequest<SupportRequest>(`${base}/${nextAction}`, {
        authenticated: true,
        replayOnUnauthorized: false,
        method: 'POST',
        body: {
          clientRequestId: requestKey.current.id,
          version: data.version,
          ...(nextAction === 'confirm'
            ? {}
            : { body: content, attachmentIds: files.map((x) => x.attachmentId) }),
        },
      });
      onChange(result);
      setBody('');
      setFiles([]);
      setUncertain(false);
      pendingAction.current = null;
      requestKey.current = { id: crypto.randomUUID(), fingerprint: '' };
      setAction('messages');
      setPage(1);
      messages.reload();
    } catch (cause) {
      const failure = normalizeError(cause);
      setUncertain(failure.category === 'network' || failure.category === 'server');
      setError(
        failure.status === 409
          ? 'Yêu cầu đã thay đổi. Bấm cập nhật, kiểm tra nội dung rồi gửi lại.'
          : getErrorMessage(failure),
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  async function upload(selected: FileList | null) {
    if (!selected || sending.current) return;
    if (files.length + selected.length > 3) {
      setError('Mỗi phản hồi tối đa 3 ảnh.');
      return;
    }
    const incoming = Array.from(selected);
    if (
      incoming.some(
        (f) => f.size > 2097152 || !['image/png', 'image/jpeg', 'image/webp'].includes(f.type),
      )
    ) {
      setError('Chọn ảnh PNG, JPEG hoặc WebP không quá 2 MB.');
      return;
    }
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      for (const file of incoming) {
        const form = new FormData();
        form.append('file', file);
        const result = await apiRequest<Attachment>(`${base}/attachments`, {
          method: 'POST',
          body: form,
          authenticated: true,
          replayOnUnauthorized: false,
        });
        setFiles((current) => [...current, result]);
      }
    } catch (cause) {
      setError(getErrorMessage(normalizeError(cause)));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  async function download(file: Attachment) {
    try {
      const value = await apiDownload(
        `${base}/attachments/${encodeURIComponent(file.attachmentId)}/download`,
        { authenticated: true },
      );
      const url = URL.createObjectURL(value.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = value.fileName ?? file.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(getErrorMessage(normalizeError(cause)));
    }
  }
  return (
    <Panel title="Trao đổi và kết quả xử lý">
      {data.resolutionText ? <Alert tone="success">{data.resolutionText}</Alert> : null}
      {data.status === 'RESOLVED' && data.autoCloseAt ? (
        <Alert>
          Vui lòng xác nhận hoặc báo còn vấn đề trước {formatDateTime(data.autoCloseAt)}. Hệ thống
          tự đóng nếu không có phản hồi trong 7 ngày.
        </Alert>
      ) : null}
      {data.status === 'CLOSED' ? (
        <Alert>
          {data.closureReason === 'NO_RESPONSE'
            ? `Hệ thống tự đóng do không có phản hồi trong 7 ngày; đây không phải xác nhận hài lòng của ${requesterName.toLowerCase()}.`
            : data.closureReason === 'AA_CONFIRMED' || data.closureReason === 'BUSINESS_CONFIRMED'
              ? `${requesterName} đã xác nhận vấn đề được giải quyết.`
              : 'Yêu cầu đã đóng theo luồng hỗ trợ trước đây.'}
        </Alert>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button
        variant="outline"
        disabled={busy}
        onClick={() => {
          messages.reload();
          onRefresh();
        }}
      >
        Cập nhật trao đổi
      </Button>
      {inboxTenantId && canWrite && data.status === 'OPEN' ? (
        <Button disabled={busy} onClick={() => void send('start')}>
          Tiếp nhận yêu cầu
        </Button>
      ) : null}
      {canCompose ? (
        <div className="support-composer mt-4 space-y-4">
          {!requester && data.status === 'IN_PROGRESS' ? (
            <SelectField
              label="Nội dung gửi"
              value={action}
              onChange={(e) => setAction(e.target.value)}
              disabled={busy || uncertain}
              options={[
                { value: 'messages', label: 'Phản hồi' },
                { value: 'request-info', label: 'Yêu cầu bổ sung' },
                { value: 'resolve', label: 'Thông báo đã giải quyết' },
              ]}
            />
          ) : null}
          <TextAreaField
            label={
              requester && data.status === 'RESOLVED'
                ? 'Vấn đề vẫn còn'
                : selectedAction === 'resolve'
                  ? 'Kết quả xử lý'
                  : 'Nội dung phản hồi'
            }
            value={body}
            maxLength={8000}
            onChange={(e) => setBody(e.target.value)}
            disabled={busy || uncertain}
          />
          <label className="support-upload block text-body">
            Ảnh đính kèm (tối đa 3 ảnh, 2 MB/ảnh)
            <input
              className="mt-2 block"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              disabled={busy || uncertain}
              onChange={(e) => {
                void upload(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          {files.map((file) => (
            <div
              key={file.attachmentId}
              className="support-draft-file flex items-center gap-2 text-body"
            >
              <span>{file.fileName}</span>
              <Button
                variant="ghost"
                disabled={busy || uncertain}
                onClick={() =>
                  setFiles((current) => current.filter((x) => x.attachmentId !== file.attachmentId))
                }
              >
                Bỏ ảnh
              </Button>
            </div>
          ))}
          {uncertain ? (
            <Alert tone="warning">
              Chưa xác nhận được phản hồi đã gửi. Kiểm tra lịch sử; nếu gửi lại sẽ dùng cùng mã để
              tránh trùng.
            </Alert>
          ) : null}
          <div className="support-composer-actions flex flex-wrap gap-3">
            <Button
              loading={busy}
              onClick={() =>
                void send(requester && data.status === 'RESOLVED' ? 'reopen' : selectedAction)
              }
            >
              {uncertain
                ? 'Kiểm tra và gửi lại'
                : requester && data.status === 'RESOLVED'
                  ? 'Vẫn còn vấn đề'
                  : selectedAction === 'resolve'
                    ? 'Gửi kết quả và đánh dấu đã giải quyết'
                    : 'Gửi phản hồi'}
            </Button>
            {requester && data.status === 'RESOLVED' ? (
              <Button
                variant="outline"
                disabled={busy || uncertain}
                onClick={() => void send('confirm')}
              >
                Đã giải quyết được
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {messages.status === 'loading' && !messages.data ? <LoadingBlock /> : null}
      {messages.status === 'error' ? (
        <ErrorBlock error={messages.error} onRetry={messages.reload} />
      ) : null}
      {messages.data ? (
        <>
          <ol className="support-message-list mt-4 divide-y divide-border">
            {messages.data.items.map((message) => (
              <li
                key={message.messageId}
                className="support-message py-4"
                data-author-role={message.authorRole}
              >
                <p className="text-caption text-fg-secondary">
                  {message.authorRole === 'SA'
                    ? 'Quản trị nền tảng'
                    : message.authorRole === 'AA'
                      ? 'Hiệp hội'
                      : message.authorRole === 'BUSINESS'
                        ? 'Doanh nghiệp'
                        : 'Hệ thống'}{' '}
                  · {formatDateTime(message.createdAt)}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words text-body">{message.body}</p>
                {message.attachments.map((file) => (
                  <Button
                    key={file.attachmentId}
                    variant="ghost"
                    onClick={() => void download(file)}
                  >
                    Tải ảnh: {file.fileName}
                  </Button>
                ))}
              </li>
            ))}
          </ol>
          {messages.data.total === 0 ? (
            <p className="mt-4 text-body text-fg-secondary">Chưa có phản hồi.</p>
          ) : null}
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(messages.data.total / 20))}
            totalCount={messages.data.total}
            onPageChange={setPage}
          />
        </>
      ) : null}
    </Panel>
  );
}
