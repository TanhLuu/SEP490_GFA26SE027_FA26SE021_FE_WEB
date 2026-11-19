import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { normalizeError } from '@/core/errors';
import { currentSessionId, useAuth } from '@/core/auth';
import { tabSessionStore } from '@/core/storage';
import { HUBS, useHubEvent } from '@/core/realtime';
import { LifecycleActions, ResourceView } from '@/features/community';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, Icon } from '@/shared/ui';
import { b2bOwnerApi } from '../api/b2bApi';
import { describeB2B, useOwnerScope } from '../model/ownerScope';
import { type ConnectionView, type ConversationView } from '../model/contracts';
import { b2bErrorMessage } from '../model/b2bModel';
import { ChatFilePicker, ChatMessageAttachments } from './ChatAttachments';
import { connectionActions } from '../model/connectionActions';
import { ReadReceiptQueue } from '../model/readReceiptQueue';

export const POLL_MS = 10_000;

export function ConversationPanel({
  connection,
  onChanged,
}: {
  connection: ConnectionView;
  onChanged: () => void;
}) {
  const { companyId, tenantId } = useOwnerScope();
  const chatActions = connectionActions(companyId, connection, tenantId).filter((action) =>
    ['unblock', 'request-again', 'accept', 'decline', 'withdraw'].includes(action.key),
  );
  const loader = useCallback(
    (signal: AbortSignal): Promise<ConversationView | null> =>
      b2bOwnerApi
        .conversation(companyId, connection.connectionId, signal)
        .catch((error: unknown) => {
          if (normalizeError(error).status === 404) return null;
          throw error;
        }),
    [companyId, connection.connectionId],
  );
  const conversation = useAsyncResource(loader);
  const { reload: reloadConversation } = conversation;
  useEffect(() => {
    if (conversation.data || connection.status !== 'CONNECTED') return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') reloadConversation();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [conversation.data, connection.status, reloadConversation]);
  const [error, setError] = useState<string | null>(null);
  const open = useSubmitAction((signal) =>
    b2bOwnerApi.openConversation(companyId, connection.connectionId, signal),
  );
  async function start() {
    setError(null);
    const outcome = await open.run();
    if (outcome.status === 'success') conversation.setData(() => outcome.value);
    else if (outcome.status === 'error') setError(b2bErrorMessage(outcome.error));
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col">
        <ResourceView resource={conversation} describe={describeB2B}>
          {(data) =>
            data ? (
              <MessageThread
                conversation={data}
                live={connection.status === 'CONNECTED'}
                onUnavailable={onChanged}
              />
            ) : connection.status === 'CONNECTED' ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
                <span className="rounded-full bg-primary-subtle p-5 text-primary">
                  <Icon name="mail" className="size-8" />
                </span>
                <p className="text-body-lg font-semibold">Bắt đầu cuộc trò chuyện</p>
                <p className="text-body text-fg-secondary">
                  Gửi lời chào để trao đổi trực tiếp với đối tác.
                </p>
                <div>
                  <Button loading={open.pending} onClick={() => void start()}>
                    Bắt đầu trao đổi
                  </Button>
                </div>
                {error ? <Alert tone="danger">{error}</Alert> : null}
              </div>
            ) : (
              <p className="flex flex-1 items-center justify-center p-6 text-body text-fg-secondary">
                Chưa có tin nhắn để xem lại.
              </p>
            )
          }
        </ResourceView>
      </div>
      {connection.status !== 'CONNECTED' ? (
        <div className="shrink-0 space-y-3 border-t border-border p-4">
          <Alert tone="warning">
            {connection.status === 'BLOCKED'
              ? 'Bạn đã chặn doanh nghiệp này. Bỏ chặn sẽ kết thúc kết nối; tin nhắn cũ vẫn được giữ.'
              : connection.status === 'CLOSED'
                ? 'Kết nối đã kết thúc. Gửi lời mời mới và chờ đối tác chấp nhận để nhắn tiếp.'
                : connection.status === 'PENDING'
                  ? connection.requestedByCompanyId.toLowerCase() === companyId.toLowerCase()
                    ? 'Đã gửi lời mời. Bạn có thể nhắn tiếp sau khi đối tác chấp nhận.'
                    : 'Bạn nhận được lời mời kết nối. Chấp nhận để tiếp tục nhắn tin.'
                  : 'Hiện không thể gửi tin nhắn cho doanh nghiệp này.'}
          </Alert>
          <LifecycleActions actions={chatActions} onDone={onChanged} describe={describeB2B} />
        </div>
      ) : null}
    </div>
  );
}

interface MessageThreadProps {
  conversation: ConversationView;
  live: boolean;
  onUnavailable: () => void;
}

export function MessageThread(props: MessageThreadProps) {
  const { companyId } = useOwnerScope();
  const { account } = useAuth();
  const sessionId = currentSessionId(tabSessionStore);
  return (
    <ScopedMessageThread
      key={`${account?.id}:${sessionId}:${companyId}:${props.conversation.conversationId}`}
      {...props}
    />
  );
}

function ScopedMessageThread({ conversation, live, onUnavailable }: MessageThreadProps) {
  const { companyId } = useOwnerScope();
  const { account } = useAuth();
  const sessionId = currentSessionId(tabSessionStore);
  const [limit, setLimit] = useState(30);
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.messages(
        companyId,
        conversation.conversationId,
        { page: 1, pageSize: limit },
        signal,
      ),
    [companyId, conversation.conversationId, limit],
  );
  const page = useAsyncResource(loader);
  const { reload } = page;
  const receipts = useRef<ReadReceiptQueue | null>(null);
  const clearRequestId = useRef<string | null>(null);
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const listRef = useRef<HTMLOListElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const nearBottom = useRef(true);
  const previousLatest = useRef<string | null>(null);
  const oldScroll = useRef<{ height: number; top: number } | null>(null);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  function scrollToLatest() {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
    nearBottom.current = true;
    setHasNewMessages(false);
  }
  useEffect(() => {
    const field = composerRef.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${Math.min(field.scrollHeight, 128)}px`;
  }, [draft, live]);
  const [error, setError] = useState<string | null>(null);
  const send = useSubmitAction((signal, content: string, selected: readonly File[]) =>
    selected.length
      ? b2bOwnerApi.sendMessageFiles(
          companyId,
          conversation.conversationId,
          content,
          selected,
          signal,
        )
      : b2bOwnerApi.sendMessage(companyId, conversation.conversationId, content, signal),
  );

  // Realtime: the hub pushes "MessageSent" metadata for this conversation; the page is re-read over
  // REST so authorization stays on the HTTP API. HTTP polling remains only while the hub is offline.
  const conversationId = conversation.conversationId;
  const realtime = useHubEvent(
    HUBS.b2bMessages,
    'MessageSent',
    (payload) => {
      const event = payload as { conversationId?: string } | null;
      if (event?.conversationId?.toLowerCase() === conversationId.toLowerCase()) reload();
    },
    {
      join: { method: 'Subscribe', args: [conversationId] },
      leave: { method: 'Unsubscribe', args: [conversationId] },
    },
    `${conversationId}:${live}`,
  );
  useEffect(() => {
    // Recover messages sent during a disconnect or before the group subscription completed.
    if (realtime) {
      reload();
      return;
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [reload, realtime]);

  const items = page.data?.items;
  useEffect(() => {
    const queue = new ReadReceiptQueue((id, signal) =>
      b2bOwnerApi.markMessage(companyId, conversation.conversationId, id, 'read', signal),
    );
    receipts.current = queue;
    return () => {
      queue.dispose();
      receipts.current = null;
    };
  }, [account?.id, sessionId, companyId, conversation.conversationId]);
  useEffect(() => {
    if (!items) return;
    // Mark the counterparty's displayed messages as read (which also records delivery).
    receipts.current?.add(
      items
        .filter(
          (message) =>
            message.senderCompanyId.toLowerCase() !== companyId.toLowerCase() &&
            !message.ownReceipt?.readAt,
        )
        .map((message) => message.messageId),
    );
  }, [items, account?.id, sessionId, companyId, conversation.conversationId]);

  async function sendDraft() {
    const content = draft.trim();
    if ((!content && files.length === 0) || !live) return;
    setError(null);
    const selected = files;
    const outcome = await send.run(content, selected);
    if (outcome.status === 'success') {
      setDraft((current) => (current === draft ? '' : current));
      setFiles((current) => current.filter((file) => !selected.includes(file)));
      nearBottom.current = true;
      reload();
    } else if (outcome.status === 'error') {
      setError(b2bErrorMessage(outcome.error));
      onUnavailable();
    }
  }

  const latestId = items?.[0]?.messageId;
  useEffect(() => {
    if (!items || !listRef.current) return;
    const list = listRef.current;
    if (oldScroll.current) {
      list.scrollTop = oldScroll.current.top + list.scrollHeight - oldScroll.current.height;
      oldScroll.current = null;
    } else if (nearBottom.current) {
      scrollToLatest();
    } else if (latestId && previousLatest.current !== latestId) {
      setHasNewMessages(true);
    }
    previousLatest.current = latestId ?? null;
  }, [items, latestId]);

  useEffect(() => {
    const list = listRef.current;
    const loaded = () => {
      if (nearBottom.current) scrollToLatest();
    };
    list?.addEventListener('chat-image-loaded', loaded);
    return () => list?.removeEventListener('chat-image-loaded', loaded);
  }, []);

  const ordered = [...(items ?? [])].reverse();
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {items?.length ? (
        <div className="shrink-0 border-b border-border px-4 py-2">
          <LifecycleActions
            describe={describeB2B}
            actions={[
              {
                key: 'clear-history',
                label: 'Xóa lịch sử trò chuyện',
                variant: 'outline',
                confirm: {
                  title: 'Xóa lịch sử trò chuyện ở phía bạn?',
                  description:
                    'Toàn bộ lịch sử hiện có sẽ không còn hiển thị với tài khoản của bạn. Đối tác vẫn giữ lịch sử. Kết nối được giữ nguyên và bạn vẫn nhận tin nhắn mới.',
                  confirmLabel: 'Xóa lịch sử',
                  danger: true,
                },
                run: (signal) => {
                  clearRequestId.current ??= crypto.randomUUID();
                  return b2bOwnerApi.clearConversationHistory(
                    companyId,
                    conversationId,
                    clearRequestId.current,
                    signal,
                  );
                },
              },
            ]}
            onDone={() => {
              clearRequestId.current = null;
              receipts.current?.clearAcknowledged();
              setHasNewMessages(false);
              nearBottom.current = true;
              page.setData((current) => ({
                items: [],
                page: 1,
                pageSize: current?.pageSize ?? limit,
                totalCount: 0,
              }));
              reload();
            }}
          />
        </div>
      ) : null}
      {page.status === 'error' ? (
        <div className="p-3">
          <Alert tone="danger">{b2bErrorMessage(page.error)}</Alert>
        </div>
      ) : null}
      <ol
        ref={listRef}
        aria-label="Tin nhắn"
        tabIndex={0}
        onScroll={() => {
          const list = listRef.current;
          if (!list) return;
          nearBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
          if (nearBottom.current) setHasNewMessages(false);
        }}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-surface-muted/50 px-4 py-4 sm:px-6"
      >
        {page.data && page.data.totalCount > page.data.items.length ? (
          <li className="text-center">
            <Button
              variant="ghost"
              onClick={() => {
                const list = listRef.current;
                if (list) oldScroll.current = { height: list.scrollHeight, top: list.scrollTop };
                setLimit((value) => Math.min(value + 30, 100));
              }}
              disabled={limit >= 100}
            >
              Xem tin nhắn cũ hơn
            </Button>
          </li>
        ) : null}
        {ordered.length === 0 && page.data ? (
          <li className="m-auto py-8 text-center text-body text-fg-secondary">Chưa có tin nhắn.</li>
        ) : null}
        {ordered.map((message, index) => {
          const mine = message.senderCompanyId.toLowerCase() === companyId.toLowerCase();
          const sent = new Date(message.sentAt);
          const previous = ordered[index - 1];
          const dayChanged =
            !previous ||
            new Date(previous.sentAt).toLocaleDateString('en-CA', {
              timeZone: 'Asia/Ho_Chi_Minh',
            }) !== sent.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
          return (
            <li key={message.messageId}>
              {dayChanged ? (
                <p className="my-3 text-center text-caption text-fg-muted">
                  {sent.toLocaleDateString('vi-VN', {
                    timeZone: 'Asia/Ho_Chi_Minh',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              ) : null}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[75%] ${mine ? 'rounded-br-sm bg-primary text-white' : 'rounded-bl-sm border border-border bg-surface text-fg'}`}
                >
                  <p className="whitespace-pre-wrap break-words text-body [overflow-wrap:anywhere]">
                    {message.content}
                  </p>
                  {message.attachments.length ? (
                    <ChatMessageAttachments companyId={companyId} files={message.attachments} />
                  ) : null}
                  <p
                    className={`mt-1 text-right text-[11px] ${mine ? 'text-white/80' : 'text-fg-muted'}`}
                  >
                    <time
                      dateTime={message.sentAt}
                      title={sent.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
                    >
                      {sent.toLocaleTimeString('vi-VN', {
                        timeZone: 'Asia/Ho_Chi_Minh',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                    {mine && message.partnerReceipt?.readAt
                      ? ' · Đối tác đã đọc'
                      : mine && message.partnerReceipt?.deliveredAt
                        ? ' · Đã giao'
                        : ''}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {hasNewMessages ? (
        <div className="absolute inset-x-0 bottom-32 flex justify-center">
          <Button variant="outline" onClick={scrollToLatest}>
            Tin nhắn mới ↓
          </Button>
        </div>
      ) : null}
      {live ? (
        <form
          noValidate
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            void sendDraft();
          }}
          className="shrink-0 border-t border-border bg-surface p-3 sm:px-5"
        >
          {error ? (
            <div className="mb-2">
              <Alert tone="danger">{error}</Alert>
            </div>
          ) : null}
          <ChatFilePicker
            files={files}
            onChange={setFiles}
            onError={setError}
            disabled={send.pending}
          />
          <div className="mt-2 flex items-end gap-3">
            <textarea
              ref={composerRef}
              aria-label="Tin nhắn"
              aria-describedby="chat-send-hint"
              rows={1}
              placeholder="Nhập tin nhắn…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing &&
                  event.keyCode !== 229
                ) {
                  event.preventDefault();
                  if (!event.repeat) void sendDraft();
                }
              }}
              className="min-h-11 max-h-32 flex-1 resize-none rounded-2xl border border-border bg-surface-muted px-4 py-2.5 text-body outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            <Button
              type="submit"
              loading={send.pending}
              disabled={!draft.trim() && files.length === 0}
            >
              <Icon name="arrowRight" className="size-4" /> Gửi
            </Button>
          </div>
          <div className="mt-1.5 flex justify-between gap-2 text-[11px] text-fg-muted">
            <span id="chat-send-hint">Enter để gửi · Shift+Enter để xuống dòng</span>
            {!realtime ? <span role="status">Đang kết nối lại…</span> : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}

// ── Meeting proposal ─────────────────────────────────────────────────────────────────────
