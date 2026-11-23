import { useCallback, useEffect, useRef, useState } from 'react';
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
import type { SupportRequest } from '@/features/platform';
import { supportConversationApi, supportThread } from '../api/supportConversationApi';
import { SupportImageAttachment } from './SupportImageAttachment';
import { SUPPORT_FILE_ACCEPT, supportFileError } from '../model/supportFiles';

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
  onComposeChange,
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
  /** Whether the reply form is shown (it waits while the other side has not answered yet). */
  onComposeChange?: (open: boolean) => void;
}) {
  const thread = supportThread({
    requestId: data.supportRequestId,
    tenantId,
    companyId,
    inboxTenantId,
  });
  const threadKey = thread.key;
  // Receivers answer and resolve in their own workspace; a resolved request is closed for good.
  const requester = !inboxTenantId && Boolean(tenantId || companyId);
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      supportConversationApi.messages<MessagePage>({ key: threadKey }, page, signal),
    [threadKey, page],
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
  const canCompose = canWrite && data.status !== 'RESOLVED';
  // Turns alternate: each side answers only after the other side has written. The newest author
  // is known from page 1 (undefined until it loads).
  const receiverRole = data.recipientTenantId ? 'AA' : 'SA';
  const newest =
    page === 1 && messages.data
      ? (messages.data.items.find((message) => message.authorRole !== 'SYSTEM')?.authorRole ?? null)
      : undefined;
  const [lastAuthor, setLastAuthor] = useState<string | null | undefined>(undefined);
  if (newest !== undefined && newest !== lastAuthor) setLastAuthor(newest);
  const myTurn =
    uncertain ||
    (lastAuthor !== undefined &&
      (lastAuthor === null ||
        (requester ? lastAuthor === receiverRole : lastAuthor !== receiverRole)));
  // Receivers keep the form while waiting so they can still resolve with a note.
  const showComposer = canCompose && (myTurn || !requester);
  useEffect(() => {
    onComposeChange?.(showComposer && myTurn);
  }, [onComposeChange, showComposer, myTurn]);

  async function send(nextAction: string) {
    if (sending.current || !canWrite) return;
    if (uncertain && pendingAction.current) nextAction = pendingAction.current;
    const content = body.trim();
    // Resolving may come without a note (the platform records a standard closing line).
    if (!content && nextAction !== 'resolve') {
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
      const result = await supportConversationApi.act<SupportRequest>(thread, nextAction, {
        clientRequestId: requestKey.current.id,
        version: data.version,
        body: content,
        attachmentIds: files.map((x) => x.attachmentId),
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
        const result = await supportConversationApi.upload<Attachment>(thread, file);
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
  const responseActions = showComposer ? (
    <>
      {myTurn ? (
        <Button loading={busy} onClick={() => void send('messages')}>
          {uncertain ? 'Kiểm tra và gửi lại' : 'Gửi phản hồi'}
        </Button>
      ) : null}
      {!requester && data.status !== 'RESOLVED' ? (
        <Button variant="outline" disabled={busy || uncertain} onClick={() => void send('resolve')}>
          Đánh dấu đã giải quyết
        </Button>
      ) : null}
    </>
  ) : null;
  return (
    <Panel title="Trao đổi và kết quả xử lý">
      {data.resolutionText ? <Alert tone="success">{data.resolutionText}</Alert> : null}
      {data.status === 'RESOLVED' && requester ? (
        <p className="text-caption text-fg-secondary">
          Yêu cầu đã kết thúc. Nếu có vấn đề khác, hãy gửi yêu cầu hỗ trợ mới.
        </p>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {canCompose && lastAuthor !== undefined && !myTurn ? (
        <Alert tone="info">
          {requester
            ? 'Đang chờ bên hỗ trợ phản hồi. Bạn có thể trả lời sau khi họ phản hồi.'
            : 'Đang chờ người gửi phản hồi. Bạn vẫn có thể đánh dấu đã giải quyết.'}
        </Alert>
      ) : null}
      {showComposer ? (
        <form
          id={replyFormId}
          className="support-reply-composer space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (myTurn) void send('messages');
          }}
        >
          <TextAreaField
            label={
              requester
                ? 'Nội dung phản hồi'
                : myTurn
                  ? 'Nội dung phản hồi hoặc kết quả xử lý (không bắt buộc khi đánh dấu đã giải quyết)'
                  : 'Kết quả xử lý (không bắt buộc)'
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
          <ol className="divide-y divide-border">
            {messages.data.items.map((message) => (
              <li key={message.messageId} className="py-3.5 first:pt-0 last:pb-0">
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
                    key={`${threadKey}/${file.attachmentId}`}
                    thread={thread}
                    attachmentId={file.attachmentId}
                    fileName={file.fileName}
                  />
                ))}
              </li>
            ))}
          </ol>
          {messages.data.total === 0 ? (
            <p className="text-body text-fg-secondary">Chưa có phản hồi.</p>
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
