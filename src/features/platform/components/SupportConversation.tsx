import { useCallback, useRef, useState } from 'react';
import { apiRequest } from '@/core/api';
import { normalizeError, getErrorMessage } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  Panel,
  TextAreaField,
  ErrorBlock,
  LoadingBlock,
  Pagination,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { SupportRequest } from '../model/contracts';
import { SupportImageAttachment } from './SupportImageAttachment';
import {
  SUPPORT_FILE_ACCEPT,
  supportFileContentType,
  supportFileError,
} from '../model/supportFiles';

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
  canWrite = true,
  replyFormId,
  onBusyChange,
}: {
  data: SupportRequest;
  tenantId?: string;
  /** Business owner channel: the requester is this company instead of an association. */
  companyId?: string;
  inboxTenantId?: string;
  onChange: (value: SupportRequest) => void;
  canWrite?: boolean;
  replyFormId?: string;
  onBusyChange?: (busy: boolean) => void;
}) {
  const scope = inboxTenantId
    ? `tenants/${encodeURIComponent(inboxTenantId)}`
    : tenantId
      ? `tenants/${encodeURIComponent(tenantId)}`
      : companyId
        ? `companies/${encodeURIComponent(companyId)}`
        : 'admin';
  const base = `/platform-tenant/api/${scope}/${inboxTenantId ? 'support-inbox' : 'support-requests'}/${encodeURIComponent(data.supportRequestId)}`;
  // Requesters reopen; receivers answer and resolve in their own workspace.
  const requester = !inboxTenantId && Boolean(tenantId || companyId);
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
  const [files, setFiles] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const requestKey = useRef({ id: crypto.randomUUID(), fingerprint: '' });
  const [uncertain, setUncertain] = useState(false);
  const pendingAction = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canCompose = canWrite && (data.status !== 'RESOLVED' || requester);

  async function send(nextAction: string) {
    if (sending.current || !canWrite) return;
    if (uncertain && pendingAction.current) nextAction = pendingAction.current;
    const content = body.trim();
    if (!content) {
      setError('Vui lòng nhập nội dung phản hồi hoặc kết quả xử lý.');
      return;
    }
    const fingerprint = JSON.stringify([nextAction, content, files.map((x) => x.attachmentId)]);
    if (requestKey.current.fingerprint !== fingerprint)
      requestKey.current = { id: crypto.randomUUID(), fingerprint };
    sending.current = true;
    onBusyChange?.(true);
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
          body: content,
          attachmentIds: files.map((x) => x.attachmentId),
        },
      });
      onChange(result);
      setBody('');
      setFiles([]);
      setUncertain(false);
      pendingAction.current = null;
      requestKey.current = { id: crypto.randomUUID(), fingerprint: '' };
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
      onBusyChange?.(false);
    }
  }
  async function upload(selected: FileList | null) {
    if (!selected || sending.current) return;
    if (files.length + selected.length > 3) {
      setError('Mỗi phản hồi tối đa 3 ảnh.');
      return;
    }
    const incoming = Array.from(selected);
    const invalid = supportFileError(incoming);
    if (invalid) {
      setError(invalid);
      return;
    }
    sending.current = true;
    onBusyChange?.(true);
    setBusy(true);
    setError(null);
    try {
      for (const file of incoming) {
        const form = new FormData();
        form.append('file', new File([file], file.name, { type: supportFileContentType(file) }));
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
      onBusyChange?.(false);
    }
  }
  const responseActions = canCompose ? (
    <>
      <Button
        loading={busy}
        onClick={() => void send(requester && data.status === 'RESOLVED' ? 'reopen' : 'messages')}
      >
        {uncertain
          ? 'Kiểm tra và gửi lại'
          : requester && data.status === 'RESOLVED'
            ? 'Vẫn cần hỗ trợ'
            : 'Gửi phản hồi'}
      </Button>
      {!requester && data.status === 'IN_PROGRESS' ? (
        <Button variant="outline" disabled={busy || uncertain} onClick={() => void send('resolve')}>
          Đánh dấu đã giải quyết
        </Button>
      ) : null}
    </>
  ) : null;
  return (
    <Panel title="Trao đổi và kết quả xử lý">
      {data.resolutionText ? <Alert tone="success">{data.resolutionText}</Alert> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {canCompose ? (
        <form
          id={replyFormId}
          className="support-reply-composer mt-4 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void send(requester && data.status === 'RESOLVED' ? 'reopen' : 'messages');
          }}
        >
          <TextAreaField
            label={
              requester && data.status === 'RESOLVED'
                ? 'Vấn đề vẫn còn'
                : 'Nội dung phản hồi hoặc kết quả xử lý'
            }
            value={body}
            maxLength={8000}
            onChange={(e) => setBody(e.target.value)}
            disabled={busy || uncertain}
          />
          <div className="space-y-2">
            <label
              htmlFor={`support-image-upload-${data.supportRequestId}`}
              className="block text-body"
            >
              Hình ảnh đính kèm (tối đa 3 ảnh, 2 MB/ảnh)
            </label>
            <input
              id={`support-image-upload-${data.supportRequestId}`}
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept={SUPPORT_FILE_ACCEPT}
              multiple
              disabled={busy || uncertain}
              onChange={(e) => {
                void upload(e.target.files);
                e.target.value = '';
              }}
            />
            <Button
              variant="outline"
              disabled={busy || uncertain || files.length >= 3}
              onClick={() => fileInputRef.current?.click()}
            >
              Tải ảnh lên
            </Button>
          </div>
          {files.map((file) => (
            <div key={file.attachmentId} className="flex items-center gap-2 text-body">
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
          {!replyFormId ? <div className="flex flex-wrap gap-3">{responseActions}</div> : null}
        </form>
      ) : null}
      {messages.status === 'loading' && !messages.data ? <LoadingBlock /> : null}
      {messages.status === 'error' ? (
        <ErrorBlock error={messages.error} onRetry={messages.reload} />
      ) : null}
      {messages.data ? (
        <>
          <ol className="mt-4 divide-y divide-border">
            {messages.data.items.map((message) => (
              <li key={message.messageId} className="py-4">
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
                  <SupportImageAttachment
                    key={`${base}/${file.attachmentId}`}
                    source={`${base}/attachments/${encodeURIComponent(file.attachmentId)}/download`}
                    fileName={file.fileName}
                  />
                ))}
              </li>
            ))}
          </ol>
          {messages.data.total === 0 ? (
            <p className="mt-4 text-body text-fg-secondary">Chưa có phản hồi.</p>
          ) : null}
          {messages.data.total > 20 ? (
            <Pagination
              page={page}
              totalPages={Math.ceil(messages.data.total / 20)}
              totalCount={messages.data.total}
              onPageChange={setPage}
            />
          ) : null}
        </>
      ) : null}
    </Panel>
  );
}
