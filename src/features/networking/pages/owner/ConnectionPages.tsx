import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { normalizeError } from '@/core/errors';
import { HUBS, useHubEvent } from '@/core/realtime';
import {
  LifecycleActions,
  ResourceView,
  When,
  type LifecycleAction,
} from '@/features/community/components/CommunityUi';
import { fromLocalInput } from '@/features/community/model/dateTime';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  CheckboxField,
  DetailList,
  FormDialog,
  Icon,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { CompanyName } from '../../components/NetworkingUi';
import { describeB2B, useCompanyName, useOwnerScope } from '../../model/ownerScope';
import {
  type ConnectionCommand,
  type ConnectionDetailView,
  type ConnectionParticipant,
  type ConnectionView,
  type ConversationView,
  type MeetingType,
} from '../../model/contracts';
import {
  b2bErrorMessage,
  CONNECTION_SOURCE_LABELS,
  connectionStatus,
  counterpartOf,
  isVersionConflict,
} from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';

import { ChatFilePicker, ChatMessageAttachments } from '../../components/ChatAttachments';
import { ConversationSidebar } from './ConnectionsWorkspacePage';
export { ConnectionListPage } from './ConnectionsWorkspacePage';

function connectionActions(
  companyId: string,
  connection: ConnectionView,
  tenantId: string,
): LifecycleAction[] {
  const incoming = connection.requestedByCompanyId.toLowerCase() !== companyId.toLowerCase();
  const run = (command: ConnectionCommand) => (signal: AbortSignal) =>
    b2bOwnerApi.transitionConnection(
      companyId,
      connection.connectionId,
      command,
      connection.version,
      signal,
    );
  const actions: LifecycleAction[] = [];
  if (connection.status === 'PENDING' && incoming) {
    actions.push({
      key: 'accept',
      label: 'Chấp nhận kết nối',
      variant: 'primary',
      run: run('accept'),
    });
    actions.push({
      key: 'decline',
      label: 'Từ chối',
      confirm: {
        title: 'Từ chối lời mời kết nối?',
        description: 'Doanh nghiệp kia sẽ thấy lời mời bị từ chối.',
        confirmLabel: 'Từ chối',
      },
      run: run('decline'),
    });
  }
  if (connection.status === 'PENDING' && !incoming) {
    actions.push({
      key: 'withdraw',
      label: 'Rút lời mời',
      run: run('withdraw'),
      confirm: {
        title: 'Rút lời mời kết nối?',
        description: 'Đối tác sẽ không thể chấp nhận lời mời này nữa.',
        confirmLabel: 'Rút lời mời',
      },
    });
  }
  if (
    connection.status === 'BLOCKED' &&
    connection.blockedByCompanyId?.toLowerCase() === companyId.toLowerCase()
  ) {
    actions.push({ key: 'unblock', label: 'Bỏ chặn', run: run('unblock') });
  }
  if (['DECLINED', 'CLOSED', 'CANCELLED'].includes(connection.status)) {
    actions.push({
      key: 'request-again',
      label: 'Gửi lại lời mời',
      run: (signal) =>
        b2bOwnerApi.requestConnection(
          companyId,
          {
            targetCompanyId: counterpartOf(connection, companyId),
            tenantId,
            sourceType: 'DIRECT',
          },
          signal,
        ),
      confirm: {
        title: 'Gửi lại lời mời kết nối?',
        description:
          'Đối tác cần chấp nhận lời mời mới để hai bên nhắn tiếp. Người vừa chủ động bỏ chặn được gửi ngay; các trường hợp khác áp dụng thời gian chờ.',
        confirmLabel: 'Gửi lời mời',
      },
    });
  }
  if (connection.status === 'CONNECTED') {
    actions.push({
      key: 'close',
      label: 'Kết thúc kết nối',
      confirm: {
        title: 'Kết thúc kết nối?',
        description: 'Cuộc trò chuyện riêng sẽ đóng; hai bên không thể nhắn tin tiếp.',
        confirmLabel: 'Kết thúc',
        danger: true,
      },
      run: run('close'),
    });
  }
  if (connection.status === 'PENDING' || connection.status === 'CONNECTED') {
    actions.push({
      key: 'block',
      label: 'Chặn',
      variant: 'danger',
      confirm: {
        title: 'Chặn doanh nghiệp này?',
        description:
          'Hai bên không thể gửi tin nhắn. Cuộc trò chuyện vẫn được giữ. Khi bỏ chặn, kết nối sẽ kết thúc; muốn nhắn lại cần gửi và chấp nhận lời mời mới.',
        confirmLabel: 'Chặn',
        danger: true,
      },
      run: run('block'),
    });
  }
  return actions;
}

/** Private messaging workspace. The Backend remains the authority for participants and actions. */
export function ConnectionDetailPage() {
  const { connectionId = '' } = useParams();
  // A route change must discard the previous partner's composer and modal state immediately.
  return <ConnectionWorkspace key={connectionId} connectionId={connectionId} />;
}

function ConnectionWorkspace({ connectionId }: { connectionId: string }) {
  const { companyId } = useOwnerScope();
  const resource = useAsyncResource(
    useCallback(
      (signal: AbortSignal) => b2bOwnerApi.connection(companyId, connectionId, signal),
      [companyId, connectionId],
    ),
  );
  const [params] = useSearchParams();
  const [section, setSection] = useState<'info' | 'meetings' | null>(() =>
    params.get('tab') === 'meetings'
      ? 'meetings'
      : params.get('tab') === 'overview'
        ? 'info'
        : null,
  );
  const { reload } = resource;
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [reload]);
  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="grid min-h-[28rem] overflow-hidden rounded-2xl border border-border bg-surface shadow-card md:h-[calc(100dvh-20rem)] md:min-h-[24rem] md:grid-cols-[18rem_minmax(0,1fr)]">
        <aside
          aria-label="Danh sách cuộc trò chuyện"
          className="hidden min-h-0 border-r border-border md:flex md:flex-col"
        >
          <ConversationSidebar selectedId={connectionId} />
        </aside>
        <ResourceView resource={resource} describe={describeB2B}>
          {(data) => (
            <section
              aria-label="Cuộc trò chuyện"
              className="flex h-[calc(100dvh-17rem)] min-h-[26rem] min-w-0 flex-col md:h-full md:min-h-0"
            >
              <ConnectionHeader
                connection={data.connection}
                onInfo={() => setSection('info')}
                onMeeting={() => setSection('meetings')}
              />
              <ConversationPanel
                key={data.connection.connectionId}
                connection={data.connection}
                onChanged={reload}
              />
              <FormDialog
                open={section === 'info'}
                title="Thông tin kết nối"
                onClose={() => setSection(null)}
              >
                <ConnectionInfo data={data} onChanged={reload} />
              </FormDialog>
              <FormDialog
                open={section === 'meetings'}
                title="Đặt lịch hẹn"
                onClose={() => setSection(null)}
              >
                {section === 'meetings' ? <MeetingTab connection={data.connection} /> : null}
              </FormDialog>
            </section>
          )}
        </ResourceView>
      </div>
    </div>
  );
}

function ConnectionHeader({
  connection,
  onInfo,
  onMeeting,
}: {
  connection: ConnectionView;
  onInfo: () => void;
  onMeeting: () => void;
}) {
  const { tenantId, companyId } = useOwnerScope();
  const counterpart = counterpartOf(connection, companyId);
  const name = useCompanyName(
    tenantId,
    counterpart,
    undefined,
    connection.companyAId === companyId ? connection.companyBName : connection.companyAName,
  );
  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">
      <Link
        aria-label="Về danh sách kết nối"
        to={networkingPaths.connections}
        className="rounded-full p-2 hover:bg-surface-muted md:hidden"
      >
        <Icon name="arrowLeft" />
      </Link>
      <span
        aria-hidden="true"
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-lg font-semibold text-primary"
      >
        {name.slice(0, 1)}
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-body-lg font-semibold text-fg">{name}</h1>
        <StatusBadge {...connectionStatus(connection.status)} />
      </div>
      <button
        type="button"
        aria-label="Đặt lịch hẹn"
        title="Đặt lịch hẹn"
        onClick={onMeeting}
        className="rounded-full p-3 text-fg-secondary hover:bg-surface-muted hover:text-primary"
      >
        <Icon name="events" />
      </button>
      <button
        type="button"
        aria-label="Thông tin kết nối"
        title="Thông tin kết nối và thao tác"
        onClick={onInfo}
        className="rounded-full p-3 text-fg-secondary hover:bg-surface-muted hover:text-primary"
      >
        <Icon name="menu" />
      </button>
    </header>
  );
}

function ConnectionInfo({
  data,
  onChanged,
}: {
  data: ConnectionDetailView;
  onChanged: () => void;
}) {
  const { companyId, tenantId } = useOwnerScope();
  const { connection } = data;
  const actions = connectionActions(companyId, connection, tenantId);
  return (
    <div className="flex flex-col gap-5">
      <Link
        className={buttonClassName('outline')}
        to={networkingPaths.company(counterpartOf(connection, companyId))}
      >
        Hồ sơ đối tác
      </Link>
      <DetailList
        items={[
          {
            label: 'Người gửi lời mời',
            value: (
              <CompanyName
                tenantId={tenantId}
                companyId={connection.requestedByCompanyId}
                own={companyId}
                name={
                  connection.requestedByCompanyId === connection.companyAId
                    ? connection.companyAName
                    : connection.companyBName
                }
              />
            ),
          },
          { label: 'Gửi lúc', value: <When value={connection.requestedAt} /> },
          { label: 'Lần đầu kết nối', value: <When value={connection.connectedAt} /> },
          ...(connection.closedAt
            ? [{ label: 'Kết thúc lúc', value: <When value={connection.closedAt} /> }]
            : []),
        ]}
      />
      {data.contexts.items.length ? (
        <div>
          <h3 className="mb-2 font-semibold">Bối cảnh kết nối</h3>
          <ul className="space-y-2 text-body text-fg-secondary">
            {data.contexts.items.map((context) => (
              <li key={context.connectionContextId}>
                {CONNECTION_SOURCE_LABELS[context.sourceType] ?? context.sourceType} ·{' '}
                <When value={context.createdAt} />
                {context.sourceType === 'BUSINESS_NEED' && context.sourceRefId ? (
                  <>
                    {' '}
                    ·{' '}
                    <Link
                      className="text-primary underline"
                      to={networkingPaths.need(context.sourceRefId)}
                    >
                      Xem bài đăng
                    </Link>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="border-t border-border pt-4">
        <LifecycleActions
          actions={actions}
          onDone={onChanged}
          describe={(error) => {
            if (isVersionConflict(error)) onChanged();
            return b2bErrorMessage(error);
          }}
        />
      </div>
      <p className="text-caption text-fg-muted">
        Nội dung tin nhắn chỉ dành cho người đại diện của hai doanh nghiệp.
      </p>
    </div>
  );
}

// ── Private conversation (connection participants only) ──────────────────────────────────

const POLL_MS = 10_000;

function ConversationPanel({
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

function MessageThread({
  conversation,
  live,
  onUnavailable,
}: {
  conversation: ConversationView;
  live: boolean;
  onUnavailable: () => void;
}) {
  const { companyId } = useOwnerScope();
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
  const acknowledged = useRef(new Set<string>());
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
    if (!items) return;
    // Mark the counterparty's displayed messages as read (which also records delivery).
    for (const message of items) {
      if (message.senderCompanyId.toLowerCase() === companyId.toLowerCase()) continue;
      if (message.ownReceipt?.readAt || acknowledged.current.has(message.messageId)) continue;
      acknowledged.current.add(message.messageId);
      void b2bOwnerApi
        .markMessage(companyId, conversation.conversationId, message.messageId, 'read')
        .catch(() => acknowledged.current.delete(message.messageId));
    }
  }, [items, companyId, conversation.conversationId]);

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
              acknowledged.current.clear();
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

/** The Backend discloses only verified representatives of this connected counterpart. */
function MeetingTab({ connection }: { connection: ConnectionView }) {
  const { companyId } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal) =>
      connection.status === 'CONNECTED'
        ? b2bOwnerApi.connectionParticipants(companyId, connection.connectionId, signal)
        : Promise.resolve<ConnectionParticipant[]>([]),
    [companyId, connection.connectionId, connection.status],
  );
  const people = useAsyncResource(loader);
  return (
    <ResourceView resource={people} describe={describeB2B}>
      {(candidates) => (
        <CreateMeetingPanel
          key={connection.version}
          connection={connection}
          candidates={candidates}
        />
      )}
    </ResourceView>
  );
}

function CreateMeetingPanel({
  connection,
  candidates,
}: {
  connection: ConnectionView;
  candidates: readonly ConnectionParticipant[];
}) {
  const { companyId } = useOwnerScope();
  const navigate = useNavigate();
  const counterpart = counterpartOf(connection, companyId);
  const [draft, setDraft] = useState({
    title: '',
    description: '',
    meetingType: 'ONLINE' as MeetingType,
    meetingUrl: '',
    locationText: '',
    startsAt: '',
    endsAt: '',
  });
  const [invited, setInvited] = useState<string[]>(candidates.map((item) => item.accountId));
  const [error, setError] = useState<string | null>(null);
  const { tenantId, tenantName } = useOwnerScope();
  const create = useSubmitAction((signal) =>
    b2bOwnerApi.createMeeting(
      companyId,
      connection.connectionId,
      {
        tenantId,
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        meetingType: draft.meetingType,
        meetingUrl: draft.meetingType === 'ONLINE' ? draft.meetingUrl.trim() : null,
        locationText: draft.meetingType === 'OFFLINE' ? draft.locationText.trim() : null,
        startsAt: fromLocalInput(draft.startsAt) ?? '',
        endsAt: fromLocalInput(draft.endsAt) ?? '',
        invitedParticipants: invited.map((accountId) => ({ companyId: counterpart, accountId })),
      },
      signal,
    ),
  );

  if (connection.status !== 'CONNECTED') {
    return (
      <Panel title="Lịch hẹn">
        <p className="text-body text-fg-secondary">
          Chỉ đặt lịch hẹn khi hai doanh nghiệp đang kết nối.
        </p>
        <Link className="text-primary underline" to={networkingPaths.meetings}>
          Xem tất cả lịch hẹn
        </Link>
      </Panel>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const start = fromLocalInput(draft.startsAt);
    const end = fromLocalInput(draft.endsAt);
    if (!draft.title.trim()) return setError('Nhập tiêu đề lịch hẹn.');
    if (!start || !end || Date.parse(start) >= Date.parse(end) || Date.parse(start) <= Date.now())
      return setError('Thời gian không hợp lệ: bắt đầu ở tương lai và trước thời điểm kết thúc.');
    if (draft.meetingType === 'ONLINE' && !/^https?:\/\/\S+$/i.test(draft.meetingUrl.trim()))
      return setError('Nhập đường dẫn họp trực tuyến (http/https).');
    if (draft.meetingType === 'OFFLINE' && !draft.locationText.trim())
      return setError('Nhập địa điểm gặp.');
    if (invited.length === 0) return setError('Chọn ít nhất một người đại diện của đối tác.');
    const outcome = await create.run();
    if (outcome.status === 'success')
      void navigate(networkingPaths.meeting(outcome.value.meetingId));
    else if (outcome.status === 'error') setError(b2bErrorMessage(outcome.error));
  }

  return (
    <Panel
      title="Đề xuất lịch hẹn"
      description="Bạn được tự động thêm vào lịch hẹn. Lịch hẹn được xác nhận khi đại diện cả hai doanh nghiệp đồng ý."
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField
          label="Tiêu đề"
          required
          maxLength={250}
          value={draft.title}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
        />
        <p className="text-caption text-fg-muted">Hạn mức lịch hẹn được tính trong {tenantName}.</p>
        <TextAreaField
          label="Nội dung (không bắt buộc)"
          rows={3}
          value={draft.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Hình thức"
            value={draft.meetingType}
            options={[
              { value: 'ONLINE', label: 'Trực tuyến' },
              { value: 'OFFLINE', label: 'Gặp trực tiếp' },
            ]}
            onChange={(event) =>
              setDraft({ ...draft, meetingType: event.target.value as MeetingType })
            }
          />
          {draft.meetingType === 'ONLINE' ? (
            <TextField
              label="Đường dẫn họp"
              type="url"
              value={draft.meetingUrl}
              onChange={(event) => setDraft({ ...draft, meetingUrl: event.target.value })}
            />
          ) : (
            <TextField
              label="Địa điểm"
              value={draft.locationText}
              maxLength={2000}
              onChange={(event) => setDraft({ ...draft, locationText: event.target.value })}
            />
          )}
          <TextField
            label="Bắt đầu"
            type="datetime-local"
            value={draft.startsAt}
            onChange={(event) => setDraft({ ...draft, startsAt: event.target.value })}
          />
          <TextField
            label="Kết thúc"
            type="datetime-local"
            value={draft.endsAt}
            onChange={(event) => setDraft({ ...draft, endsAt: event.target.value })}
          />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-body font-semibold text-fg">Mời đại diện đối tác</legend>
          {candidates.length === 0 ? (
            <Alert tone="info" title="Chưa xác định được người đại diện của đối tác">
              Chưa có người đại diện đủ điều kiện của đối tác. Hãy thử tải lại sau.
            </Alert>
          ) : (
            candidates.map(({ accountId, displayName }) => (
              <CheckboxField
                key={accountId}
                label={displayName}
                description="Người đại diện đã được hệ thống xác thực của đối tác."
                checked={invited.includes(accountId)}
                onChange={(checked) =>
                  setInvited((current) =>
                    checked
                      ? [...current, accountId]
                      : current.filter((item) => item !== accountId),
                  )
                }
              />
            ))
          )}
        </fieldset>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div>
          <Button type="submit" loading={create.pending} disabled={candidates.length === 0}>
            Gửi đề xuất lịch hẹn
          </Button>
        </div>
      </form>
    </Panel>
  );
}
