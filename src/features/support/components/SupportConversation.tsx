import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { normalizeError, getErrorMessage } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  Panel,
  TextAreaField,
  ErrorBlock,
  Icon,
  LoadingBlock,
  Pagination,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { SupportRequest } from '@/features/platform';
import { supportConversationApi, supportThread } from '../api/supportConversationApi';
import { SupportImageAttachment } from './SupportImageAttachment';
import { SUPPORT_FILE_ACCEPT, supportFileError } from '../model/supportFiles';
import { supportAuthorLabel, supportReceiverRole } from '../model/support';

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
  inboxTenantId,
  onChange,
  onRefresh,
  canWrite = true,
  replyFormId,
  onBusyChange,
  onComposeChange,
}: {
  data: SupportRequest;
  tenantId?: string;
  inboxTenantId?: string;
  onChange: (value: SupportRequest) => void;
  /** Reads the request again after it changed on the other side. */
  onRefresh: () => void;
  canWrite?: boolean;
  replyFormId?: string;
  onBusyChange?: (busy: boolean) => void;
  /** Whether the reply form is shown (it waits while the other side has not answered yet). */
  onComposeChange?: (open: boolean) => void;
}) {
  const thread = supportThread({
    requestId: data.supportRequestId,
    tenantId,
    inboxTenantId,
  });
  const threadKey = thread.key;
  // Receivers answer and resolve in their own workspace; a resolved request is closed for good.
  const requester = !inboxTenantId && Boolean(tenantId);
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
  const receiverRole = supportReceiverRole(data);
  // The viewer: an association (asking, or answering its inbox) or the platform.
  const myRole = inboxTenantId || tenantId ? 'AA' : 'SA';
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
      if (failure.status === 409) {
        // The other side wrote or resolved meanwhile: show the newest version and keep the unsent text.
        requestKey.current = { id: crypto.randomUUID(), fingerprint: '' };
        setError(
          'Yêu cầu vừa có thay đổi và đã được tải lại, nội dung của bạn chưa được gửi. Đọc phần mới rồi gửi lại nếu cần.',
        );
        setPage(1);
        messages.reload();
        onRefresh();
      } else setError(getErrorMessage(failure));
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
  // Page 1 holds the newest messages; the thread reads like a chat, oldest at the top.
  const ordered = messages.data ? [...messages.data.items].reverse() : [];
  const replied = lastAuthor !== undefined && lastAuthor !== null;
  const receiverName = supportAuthorLabel(receiverRole, data.recipientName);
  const latestAnswer =
    page === 1
      ? messages.data?.items.find((message) => message.authorRole === receiverRole)
      : undefined;
  const answeredMe = requester && data.status !== 'RESOLVED' && lastAuthor === receiverRole;
  const composer = showComposer ? (
    <form
      id={replyFormId}
      className="support-reply-composer space-y-4 border-t border-border pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (myTurn) void send('messages');
      }}
    >
      <TextAreaField
        label={
          requester
            ? 'Trả lời của bạn'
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
          Chưa xác nhận được phản hồi đã gửi. Kiểm tra lịch sử; nếu gửi lại sẽ dùng cùng mã để tránh
          trùng.
        </Alert>
      ) : null}
      {!replyFormId ? <div className="flex flex-wrap gap-3">{responseActions}</div> : null}
    </form>
  ) : null;
  return (
    <Panel title="Trao đổi và kết quả xử lý">
      {requester ? (
        <SupportProgress
          steps={[
            { label: 'Đã gửi', done: true },
            { label: 'Đang xử lý', done: data.status !== 'OPEN' || replied },
            { label: 'Đã phản hồi', done: replied || data.status === 'RESOLVED' },
            { label: 'Đã giải quyết', done: data.status === 'RESOLVED' },
          ]}
        />
      ) : null}
      {data.resolutionText ? <Alert tone="success">{data.resolutionText}</Alert> : null}
      {data.status === 'RESOLVED' && requester ? (
        <p className="text-caption text-fg-secondary">
          Yêu cầu đã kết thúc. Nếu có vấn đề khác, hãy gửi yêu cầu hỗ trợ mới.
        </p>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {answeredMe ? (
        <Alert tone="success" title={`${receiverName} đã phản hồi`}>
          {latestAnswer ? `Lúc ${formatDateTime(latestAnswer.createdAt)}. ` : ''}
          {canCompose ? 'Đến lượt bạn: đọc phản hồi và trả lời ở cuối khung trao đổi.' : null}
        </Alert>
      ) : canCompose && lastAuthor !== undefined && !myTurn ? (
        <Alert tone="info">
          {requester
            ? `Đã gửi, đang chờ ${receiverName} phản hồi. Bạn có thể trả lời sau khi họ phản hồi.`
            : 'Đang chờ người gửi phản hồi. Bạn vẫn có thể đánh dấu đã giải quyết.'}
        </Alert>
      ) : null}
      {messages.status === 'loading' && !messages.data ? <LoadingBlock /> : null}
      {messages.status === 'error' ? (
        <ErrorBlock error={messages.error} onRetry={messages.reload} />
      ) : null}
      {messages.data ? (
        <>
          {messages.data.total > 20 ? (
            <Pagination
              page={page}
              totalPages={Math.ceil(messages.data.total / 20)}
              totalCount={messages.data.total}
              onPageChange={setPage}
            />
          ) : null}
          {messages.data.total === 0 ? (
            <p className="text-body text-fg-secondary">
              {requester ? `Chưa có phản hồi từ ${receiverName}.` : 'Chưa có phản hồi.'}
            </p>
          ) : (
            <ol className="flex flex-col gap-3" aria-label="Các tin trao đổi, cũ nhất ở trên">
              {ordered.map((message) => (
                <SupportMessageItem
                  key={message.messageId}
                  message={message}
                  mine={message.authorRole === myRole}
                  author={supportAuthorLabel(message.authorRole, data.recipientName)}
                >
                  {message.attachments.map((file) => (
                    <SupportImageAttachment
                      key={`${threadKey}/${file.attachmentId}`}
                      thread={thread}
                      attachmentId={file.attachmentId}
                      fileName={file.fileName}
                    />
                  ))}
                </SupportMessageItem>
              ))}
            </ol>
          )}
        </>
      ) : null}
      {composer}
      {!showComposer && body.trim() ? (
        <Alert tone="info" title="Nội dung bạn chưa gửi">
          <span className="whitespace-pre-wrap break-words">{body}</span>
        </Alert>
      ) : null}
    </Panel>
  );
}

/** Sent → in progress → answered → resolved, for the side that asked. */
function SupportProgress({ steps }: { steps: { label: string; done: boolean }[] }) {
  const current = steps.findIndex((step) => !step.done);
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1" aria-label="Tiến trình xử lý">
      {steps.map((step, index) => (
        <li key={step.label} className="flex items-center gap-2 text-caption">
          {index > 0 ? (
            <span
              aria-hidden="true"
              className={`h-px w-6 ${step.done ? 'bg-success' : 'bg-border-strong'}`}
            />
          ) : null}
          <span
            aria-hidden="true"
            className={`grid h-5 w-5 place-items-center rounded-pill border ${
              step.done
                ? 'border-success bg-success text-fg-on-action'
                : index === current
                  ? 'border-fg bg-surface text-fg'
                  : 'border-border-strong bg-surface text-fg-muted'
            }`}
          >
            {step.done ? <Icon name="check" className="h-3 w-3" /> : index + 1}
          </span>
          <span
            className={
              step.done || index === current ? 'font-semibold text-fg' : 'text-fg-secondary'
            }
          >
            {step.label}
            <span className="sr-only">
              {step.done ? ' (xong)' : index === current ? ' (đang ở bước này)' : ''}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** One chat bubble: mine on the right, the other side on the left, system lines centred. */
function SupportMessageItem({
  message,
  mine,
  author,
  children,
}: {
  message: Message;
  mine: boolean;
  author: string;
  children?: ReactNode;
}) {
  if (message.authorRole === 'SYSTEM')
    return (
      <li className="text-center text-caption text-fg-secondary">
        {message.body} · {formatDateTime(message.createdAt)}
      </li>
    );
  return (
    <li className={`flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
      <p className="text-caption text-fg-secondary">
        <span className={mine ? 'font-semibold text-fg' : 'font-semibold text-primary'}>
          {mine ? 'Bạn' : author}
        </span>{' '}
        · {formatDateTime(message.createdAt)}
      </p>
      <div
        className={`max-w-[min(36rem,90%)] rounded-lg border px-4 py-3 ${
          mine ? 'border-primary-subtle bg-primary-subtle' : 'border-border bg-surface'
        }`}
      >
        <p className="whitespace-pre-wrap break-words text-body text-fg">{message.body}</p>
        {children}
      </div>
    </li>
  );
}
