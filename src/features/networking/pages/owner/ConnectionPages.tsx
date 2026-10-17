import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { normalizeError } from '@/core/errors';
import { HUBS, useHubEvent } from '@/core/realtime';
import {
  LifecycleActions,
  PagedList,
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
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
  Timeline,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { CompanyName } from '../../components/NetworkingUi';
import { describeB2B, useCompanyName, useOwnerScope } from '../../model/ownerScope';
import {
  CONNECTION_STATUSES,
  OUTCOME_TYPES,
  type ConnectionCommand,
  type ConnectionHistoryView,
  type ConnectionParticipant,
  type ConnectionView,
  type ConversationView,
  type MeetingType,
  type OutcomeResponse,
  type OutcomeType,
  type OutcomeView,
} from '../../model/contracts';
import {
  b2bErrorMessage,
  CONNECTION_SOURCE_LABELS,
  connectionStatus,
  counterpartOf,
  errorCode,
  isVersionConflict,
  OUTCOME_RESPONSE_LABELS,
  OUTCOME_TYPE_LABELS,
} from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';

/** `/business/networking/connections`. */
export function ConnectionListPage() {
  const { companyId, tenantId } = useOwnerScope();
  const [query, setQuery] = useState({ status: '', direction: '', page: 1 });
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.connections(
        companyId,
        { page: query.page, pageSize: 20, status: query.status, direction: query.direction },
        signal,
      ),
    [companyId, query],
  );
  const connections = useAsyncResource(loader);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kết nối doanh nghiệp"
        description="Lời mời và kết nối của doanh nghiệp trong tất cả hiệp hội. Mở từng kết nối để trao đổi riêng."
        breadcrumbs={[{ label: 'Giao thương', to: networkingPaths.home }, { label: 'Kết nối' }]}
      />
      <div role="tablist" aria-label="Danh sách kết nối" className="flex flex-wrap gap-2">
        {(
          [
            ['', '', 'Tất cả'],
            ['PENDING', 'INCOMING', 'Nhận được'],
            ['PENDING', 'OUTGOING', 'Đã gửi'],
            ['CONNECTED', '', 'Đã kết nối'],
          ] as const
        ).map(([status, direction, label]) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={query.status === status && query.direction === direction}
            className={buttonClassName(
              query.status === status && query.direction === direction ? 'primary' : 'ghost',
            )}
            onClick={() => setQuery({ status, direction, page: 1 })}
          >
            {label}
          </button>
        ))}
      </div>
      <Panel flush>
        <div className="max-w-xs p-5 pb-0">
          <SelectField
            label="Trạng thái"
            value={query.status}
            placeholder="Tất cả trạng thái"
            options={CONNECTION_STATUSES.map((value) => ({
              value,
              label: connectionStatus(value).label,
            }))}
            onChange={(event) => setQuery({ status: event.target.value, direction: '', page: 1 })}
          />
        </div>
        <ResourceView resource={connections} describe={describeB2B}>
          {(data) => (
            <PagedList
              page={data}
              loading={connections.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{
                icon: 'network',
                title: 'Chưa có kết nối',
                description:
                  'Tìm doanh nghiệp trong danh bạ hoặc phản hồi bài đăng để bắt đầu kết nối.',
                action: (
                  <Link className={buttonClassName('outline')} to={networkingPaths.directory}>
                    Mở danh bạ
                  </Link>
                ),
              }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((connection) => {
                    const incoming =
                      connection.requestedByCompanyId.toLowerCase() !== companyId.toLowerCase();
                    return (
                      <li
                        key={connection.connectionId}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-body-lg font-semibold text-fg">
                            <CompanyName
                              tenantId={tenantId}
                              companyId={counterpartOf(connection, companyId)}
                              name={
                                connection.companyAId === companyId
                                  ? connection.companyBName
                                  : connection.companyAName
                              }
                            />
                          </p>
                          <p className="text-caption text-fg-secondary">
                            {incoming ? 'Lời mời nhận được' : 'Lời mời đã gửi'} ·{' '}
                            <When
                              value={
                                connection.status === 'CONNECTED'
                                  ? connection.connectedAt
                                  : connection.requestedAt
                              }
                            />
                          </p>
                        </div>
                        <StatusBadge {...connectionStatus(connection.status)} />
                        <Link
                          className={buttonClassName('outline')}
                          to={networkingPaths.connection(connection.connectionId)}
                        >
                          {connection.status === 'PENDING' && incoming ? 'Phản hồi' : 'Mở'}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
    </div>
  );
}

function connectionActions(
  companyId: string,
  connection: ConnectionView,
  reason: string,
  tenantId: string,
): LifecycleAction[] {
  const incoming = connection.requestedByCompanyId.toLowerCase() !== companyId.toLowerCase();
  const run = (command: ConnectionCommand) => (signal: AbortSignal) =>
    b2bOwnerApi.transitionConnection(
      companyId,
      connection.connectionId,
      command,
      connection.version,
      reason.trim() || null,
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
            reason: reason.trim() || null,
          },
          signal,
        ),
      confirm: {
        title: 'Gửi lại lời mời kết nối?',
        description:
          'Cần còn quyền giao thương tại hiệp hội đang chọn và đáp ứng thời gian chờ chống làm phiền.',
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
          'Hai bên không thể tiếp tục nhắn tin hoặc gửi lời mời cho tới khi bên chặn bỏ chặn.',
        confirmLabel: 'Chặn',
        danger: true,
      },
      run: run('block'),
    });
  }
  return actions;
}

type Tab = 'overview' | 'messages' | 'meetings' | 'outcomes';

/** `/business/networking/connections/:connectionId`: participants only (Backend-enforced). */
export function ConnectionDetailPage() {
  const { connectionId = '' } = useParams();
  const { companyId, tenantId } = useOwnerScope();
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const [detail, history] = await Promise.all([
        b2bOwnerApi.connection(companyId, connectionId, signal),
        b2bOwnerApi.connectionHistory(companyId, connectionId, signal),
      ]);
      return { ...detail, history: history.items };
    },
    [companyId, connectionId],
  );
  const resource = useAsyncResource(loader);
  const [tab, setTab] = useState<Tab>('overview');
  const [reason, setReason] = useState('');
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <ResourceView
        resource={resource}
        describe={(error) =>
          b2bErrorMessage(error, {
            notFound:
              'Không tìm thấy kết nối, hoặc doanh nghiệp của bạn không tham gia kết nối này.',
          })
        }
      >
        {(data) => {
          const { connection } = data;
          const counterpart = counterpartOf(connection, companyId);
          const actions = connectionActions(companyId, connection, reason, tenantId);
          return (
            <>
              <ConnectionHeader connection={connection} counterpart={counterpart} />
              <div role="tablist" aria-label="Kết nối" className="flex flex-wrap gap-2">
                {(
                  [
                    ['overview', 'Tổng quan'],
                    ['messages', 'Trao đổi riêng'],
                    ['meetings', 'Lịch hẹn'],
                    ['outcomes', 'Kết quả'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    role="tab"
                    type="button"
                    aria-selected={tab === key}
                    className={buttonClassName(tab === key ? 'primary' : 'ghost')}
                    onClick={() => setTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {tab === 'overview' ? (
                <>
                  <Panel title="Thông tin">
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
                        {
                          label: 'Lần đầu kết nối',
                          value: <When value={connection.connectedAt} />,
                        },
                        { label: 'Kết thúc lúc', value: <When value={connection.closedAt} /> },
                      ]}
                    />
                  </Panel>
                  {actions.length > 0 ? (
                    <Panel title="Thao tác">
                      <div className="flex flex-col gap-3">
                        <TextField
                          label="Lý do (không bắt buộc)"
                          value={reason}
                          maxLength={4000}
                          onChange={(event) => setReason(event.target.value)}
                        />
                        <LifecycleActions
                          actions={actions}
                          describe={(error) => {
                            if (isVersionConflict(error)) resource.reload();
                            return b2bErrorMessage(error);
                          }}
                          onDone={() => {
                            setReason('');
                            resource.reload();
                          }}
                        />
                      </div>
                    </Panel>
                  ) : null}
                  <Panel title="Bối cảnh kết nối">
                    {data.contexts.items.length === 0 ? (
                      <p className="text-body text-fg-secondary">Chưa có bối cảnh hiển thị.</p>
                    ) : (
                      <ul className="flex flex-col gap-2">
                        {data.contexts.items.map((context) => (
                          <li key={context.connectionContextId} className="text-body">
                            <strong>
                              {CONNECTION_SOURCE_LABELS[context.sourceType] ?? context.sourceType}
                            </strong>{' '}
                            · <When value={context.createdAt} />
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
                    )}
                  </Panel>
                  <Panel title="Lịch sử trạng thái">
                    <HistoryTimeline history={data.history} />
                  </Panel>
                </>
              ) : null}
              {tab === 'messages' ? <ConversationPanel connection={connection} /> : null}
              {tab === 'meetings' ? <MeetingTab connection={connection} /> : null}
              {tab === 'outcomes' ? <OutcomesPanel connection={connection} /> : null}
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

function ConnectionHeader({
  connection,
  counterpart,
}: {
  connection: ConnectionView;
  counterpart: string;
}) {
  const { tenantId, companyId } = useOwnerScope();
  const name = useCompanyName(
    tenantId,
    counterpart,
    undefined,
    connection.companyAId === companyId ? connection.companyBName : connection.companyAName,
  );
  return (
    <PageHeader
      title={name}
      meta={<StatusBadge {...connectionStatus(connection.status)} />}
      breadcrumbs={[
        { label: 'Giao thương', to: networkingPaths.home },
        { label: 'Kết nối', to: networkingPaths.connections },
        { label: name },
      ]}
      actions={
        <Link className={buttonClassName('outline')} to={networkingPaths.company(counterpart)}>
          Hồ sơ đối tác
        </Link>
      }
    />
  );
}

function HistoryTimeline({ history }: { history: readonly ConnectionHistoryView[] }) {
  if (history.length === 0) return <p className="text-body text-fg-secondary">Chưa có lịch sử.</p>;
  return (
    <Timeline
      label="Lịch sử trạng thái kết nối"
      entries={history.map((entry) => ({
        id: entry.connectionHistoryId,
        title: `${entry.fromStatus ? `${connectionStatus(entry.fromStatus).label} → ` : ''}${connectionStatus(entry.toStatus).label}`,
        meta: <When value={entry.occurredAt} />,
        description: entry.reason ?? undefined,
      }))}
    />
  );
}

// ── Private conversation (connection participants only) ──────────────────────────────────

const POLL_MS = 10_000;

function ConversationPanel({ connection }: { connection: ConnectionView }) {
  const { companyId } = useOwnerScope();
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
    <Panel
      title="Trao đổi riêng"
      description="Chỉ người đại diện của hai doanh nghiệp trong kết nối xem được nội dung. Quản trị hiệp hội và nền tảng không xem được tin nhắn."
    >
      <ResourceView resource={conversation} describe={describeB2B}>
        {(data) =>
          data ? (
            <MessageThread conversation={data} live={connection.status === 'CONNECTED'} />
          ) : connection.status === 'CONNECTED' ? (
            <div className="flex flex-col gap-3">
              <p className="text-body text-fg-secondary">Hai doanh nghiệp chưa bắt đầu trao đổi.</p>
              <div>
                <Button loading={open.pending} onClick={() => void start()}>
                  Bắt đầu trao đổi
                </Button>
              </div>
              {error ? <Alert tone="danger">{error}</Alert> : null}
            </div>
          ) : (
            <p className="text-body text-fg-secondary">
              Chỉ trao đổi được khi hai doanh nghiệp đang kết nối.
            </p>
          )
        }
      </ResourceView>
    </Panel>
  );
}

function MessageThread({ conversation, live }: { conversation: ConversationView; live: boolean }) {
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
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const send = useSubmitAction((signal, content: string) =>
    b2bOwnerApi.sendMessage(companyId, conversation.conversationId, content, signal),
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
    conversationId,
  );
  useEffect(() => {
    if (realtime) return;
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content) return;
    setError(null);
    const outcome = await send.run(content);
    if (outcome.status === 'success') {
      setDraft('');
      reload();
    } else if (outcome.status === 'error') {
      setError(b2bErrorMessage(outcome.error));
    }
  }

  const ordered = [...(items ?? [])].reverse();
  return (
    <div className="flex flex-col gap-4">
      {page.status === 'error' && !page.data ? (
        <Alert tone="danger">{b2bErrorMessage(page.error)}</Alert>
      ) : null}
      {page.data && page.data.totalCount > page.data.items.length ? (
        <div>
          <Button
            variant="ghost"
            onClick={() => setLimit((value) => Math.min(value + 30, 100))}
            disabled={limit >= 100}
          >
            Xem tin nhắn cũ hơn
          </Button>
        </div>
      ) : null}
      <ol aria-label="Tin nhắn" className="flex max-h-[28rem] flex-col gap-3 overflow-y-auto">
        {ordered.length === 0 && page.data ? (
          <li className="text-body text-fg-secondary">Chưa có tin nhắn.</li>
        ) : null}
        {ordered.map((message) => {
          const mine = message.senderCompanyId.toLowerCase() === companyId.toLowerCase();
          return (
            <li
              key={message.messageId}
              className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-md border px-3 py-2 ${mine ? 'border-primary bg-primary/5' : 'border-border bg-surface'}`}
              >
                {message.deletedAt ? (
                  <p className="text-body italic text-fg-muted">Tin nhắn đã bị xóa.</p>
                ) : (
                  <p className="whitespace-pre-line break-words text-body text-fg">
                    {message.content}
                  </p>
                )}
                {message.attachments.length > 0 ? (
                  <p className="text-caption text-fg-muted">
                    {message.attachments.length} tệp đính kèm (chưa hỗ trợ tải trên web)
                  </p>
                ) : null}
                <p className="mt-1 text-caption text-fg-muted">
                  {mine ? 'Bạn' : 'Đối tác'} · <When value={message.sentAt} />
                  {!mine && message.ownReceipt?.readAt ? ' · Đã đọc' : ''}
                  {mine && message.partnerReceipt?.readAt
                    ? ' · Đối tác đã đọc'
                    : mine && message.partnerReceipt?.deliveredAt
                      ? ' · Đã giao cho đối tác'
                      : ''}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {live ? (
        <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-2">
          <TextAreaField
            label="Tin nhắn"
            rows={3}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div>
            <Button type="submit" loading={send.pending} disabled={!draft.trim()}>
              Gửi
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-caption text-fg-secondary">
          Kết nối đã kết thúc; cuộc trò chuyện chỉ còn xem lại.
        </p>
      )}
      <p className="text-caption text-fg-muted">
        {realtime
          ? 'Tin nhắn mới hiển thị ngay khi đối tác gửi.'
          : `Đang mất kết nối thời gian thực; tin nhắn được cập nhật mỗi ${POLL_MS / 1000} giây.`}{' '}
        Hệ thống chỉ cho biết trạng thái đã nhận/đã đọc của chính bạn; trạng thái đọc của đối tác
        chưa được cung cấp. Đính kèm tệp chưa khả dụng.
      </p>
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

// ── Outcomes ─────────────────────────────────────────────────────────────────────────────

function OutcomesPanel({ connection }: { connection: ConnectionView }) {
  const { companyId } = useOwnerScope();
  const loader = useCallback(
    (signal: AbortSignal) => b2bOwnerApi.outcomes(companyId, connection.connectionId, signal),
    [companyId, connection.connectionId],
  );
  const outcomes = useAsyncResource(loader);
  return (
    <>
      <Panel
        title="Kết quả kết nối"
        description="Mỗi bên ghi nhận kết quả; bên còn lại xác nhận, ghi nhận hoặc không đồng ý."
      >
        <ResourceView resource={outcomes} describe={describeB2B}>
          {(data) =>
            data.items.length === 0 ? (
              <p className="text-body text-fg-secondary">Chưa có kết quả nào được ghi nhận.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {data.items.map((outcome) => (
                  <OutcomeItem
                    key={outcome.connectionOutcomeId}
                    outcome={outcome}
                    onChanged={outcomes.reload}
                  />
                ))}
              </ul>
            )
          }
        </ResourceView>
      </Panel>
      {connection.status === 'CONNECTED' || connection.status === 'CLOSED' ? (
        <Panel title="Ghi nhận kết quả">
          <ReportOutcome connectionId={connection.connectionId} onReported={outcomes.reload} />
        </Panel>
      ) : null}
    </>
  );
}

function OutcomeItem({ outcome, onChanged }: { outcome: OutcomeView; onChanged: () => void }) {
  const { companyId } = useOwnerScope();
  const mine = outcome.reportedByCompanyId.toLowerCase() === companyId.toLowerCase();
  const answered = outcome.confirmations.some(
    (item) => item.companyId.toLowerCase() === companyId.toLowerCase(),
  );
  return (
    <li className="flex flex-col gap-2 rounded-md border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body font-semibold text-fg">
          {OUTCOME_TYPE_LABELS[outcome.outcomeType] ?? outcome.outcomeType}
          <span className="font-normal text-fg-secondary">
            {' '}
            · {mine ? 'Bạn ghi nhận' : 'Đối tác ghi nhận'}
          </span>
        </p>
        <StatusBadge
          label={
            outcome.isBilaterallyConfirmed
              ? 'Hai bên đã xác nhận'
              : outcome.counterpartyConfirmationStatus
                ? (OUTCOME_RESPONSE_LABELS[outcome.counterpartyConfirmationStatus] ??
                  outcome.counterpartyConfirmationStatus)
                : 'Chờ phản hồi'
          }
          tone={
            outcome.isBilaterallyConfirmed
              ? 'success'
              : outcome.counterpartyConfirmationStatus === 'DISPUTED'
                ? 'danger'
                : 'info'
          }
        />
      </div>
      {outcome.summary ? (
        <p className="whitespace-pre-line text-body text-fg-secondary">{outcome.summary}</p>
      ) : null}
      <p className="text-caption text-fg-muted">
        <When value={outcome.reportedAt} />
      </p>
      {outcome.confirmations.map((item) => (
        <p key={item.outcomeConfirmationId} className="text-caption text-fg-secondary">
          {item.companyId.toLowerCase() === companyId.toLowerCase() ? 'Bạn' : 'Đối tác'}:{' '}
          {OUTCOME_RESPONSE_LABELS[item.status] ?? item.status}
          {item.comment ? ` — ${item.comment}` : ''}
        </p>
      ))}
      {!mine && !answered ? <RespondOutcome outcome={outcome} onDone={onChanged} /> : null}
    </li>
  );
}

function RespondOutcome({ outcome, onDone }: { outcome: OutcomeView; onDone: () => void }) {
  const { companyId } = useOwnerScope();
  const [status, setStatus] = useState<OutcomeResponse>('CONFIRMED');
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const respond = useSubmitAction((signal) =>
    b2bOwnerApi.respondOutcome(
      companyId,
      outcome.connectionOutcomeId,
      { status, comment: comment.trim() || null },
      signal,
    ),
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (status === 'DISPUTED' && !comment.trim()) return setError('Nhập lý do không đồng ý.');
    const result = await respond.run();
    if (result.status === 'success') onDone();
    else if (result.status === 'error') setError(b2bErrorMessage(result.error));
  }
  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label="Phản hồi"
          value={status}
          options={(['CONFIRMED', 'ACKNOWLEDGED', 'DISPUTED'] as const).map((value) => ({
            value,
            label: OUTCOME_RESPONSE_LABELS[value],
          }))}
          onChange={(event) => setStatus(event.target.value as OutcomeResponse)}
        />
        <TextField
          label={status === 'DISPUTED' ? 'Lý do (bắt buộc)' : 'Ghi chú (không bắt buộc)'}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div>
        <Button type="submit" variant="outline" loading={respond.pending}>
          Gửi phản hồi
        </Button>
      </div>
    </form>
  );
}

function ReportOutcome({
  connectionId,
  onReported,
}: {
  connectionId: string;
  onReported: () => void;
}) {
  const { companyId } = useOwnerScope();
  const [outcomeType, setOutcomeType] = useState<OutcomeType>('FOLLOW_UP');
  const [summary, setSummary] = useState('');
  const [error, setError] = useState<string | null>(null);
  const report = useSubmitAction((signal) =>
    b2bOwnerApi.reportOutcome(
      companyId,
      connectionId,
      { outcomeType, summary: summary.trim() || null },
      signal,
    ),
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const result = await report.run();
    if (result.status === 'success') {
      setSummary('');
      onReported();
    } else if (result.status === 'error') {
      setError(
        errorCode(result.error) === 'OUTCOME_TEXT_TOO_LONG'
          ? 'Tóm tắt tối đa 10.000 ký tự.'
          : b2bErrorMessage(result.error),
      );
    }
  }
  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <SelectField
        label="Kết quả"
        value={outcomeType}
        options={OUTCOME_TYPES.map((value) => ({ value, label: OUTCOME_TYPE_LABELS[value] }))}
        onChange={(event) => setOutcomeType(event.target.value as OutcomeType)}
      />
      <TextAreaField
        label="Tóm tắt (không bắt buộc)"
        rows={3}
        maxLength={10000}
        value={summary}
        onChange={(event) => setSummary(event.target.value)}
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div>
        <Button type="submit" loading={report.pending}>
          Ghi nhận kết quả
        </Button>
      </div>
    </form>
  );
}
