import { useCallback, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useBusinessAssociations } from '@/features/community/model/scopeContext';
import { PagedList, ResourceView, When } from '@/features/community/components/CommunityUi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  ConfirmDialog,
  Icon,
  PageHeader,
  Panel,
  SelectField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { CompanyName } from '../../components/NetworkingUi';
import { b2bErrorMessage, connectionStatus, counterpartOf } from '../../model/b2bModel';
import type { ConnectionCommand, ConnectionView } from '../../model/contracts';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import { networkingPaths } from '../../networkingPaths';
import { BusinessWorkspaceHero } from '@/shared/ui/BusinessWorkspaceHero';

export function ConnectionListPage() {
  const { companyId, tenantId } = useOwnerScope();
  const workspace = useBusinessAssociations();
  const [params, setParams] = useSearchParams();
  const requestedView = params.get('view');
  const view =
    requestedView === 'contacts' || requestedView === 'invitations' ? requestedView : 'messages';
  const messaging = view === 'messages';
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState({ keyword: '', tenantId: '', page: 1 });
  const [receivedPage, setReceivedPage] = useState(1);
  const [sentPage, setSentPage] = useState(1);
  const contacts = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        b2bOwnerApi.connections(
          companyId,
          {
            page: query.page,
            pageSize: 20,
            ...(messaging ? { messaging: true } : { status: 'CONNECTED' }),
            keyword: query.keyword || undefined,
            tenantId: query.tenantId || undefined,
          },
          signal,
        ),
      [companyId, query, messaging],
    ),
  );
  const received = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        b2bOwnerApi.connections(
          companyId,
          {
            page: receivedPage,
            pageSize: 20,
            status: 'PENDING',
            direction: 'INCOMING',
          },
          signal,
        ),
      [companyId, receivedPage],
    ),
  );
  const sent = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        b2bOwnerApi.connections(
          companyId,
          {
            page: sentPage,
            pageSize: 20,
            status: 'PENDING',
            direction: 'OUTGOING',
          },
          signal,
        ),
      [companyId, sentPage],
    ),
  );
  const [feedback, setFeedback] = useState<string>();
  const reload = () => {
    contacts.reload();
    received.reload();
    sent.reload();
  };
  function search(event: FormEvent) {
    event.preventDefault();
    setQuery((old) => ({ ...old, keyword: draft.trim(), page: 1 }));
  }
  const associations = workspace?.associations.data ?? [];
  function cards(items: ConnectionView[], mode: 'contacts' | 'received' | 'sent' | 'messages') {
    return (
      <ul
        className={mode === 'messages' ? 'divide-y divide-border' : 'grid gap-4 p-4 sm:grid-cols-2'}
      >
        {items.map((connection) => (
          <ConnectionCard
            key={connection.connectionId}
            connection={connection}
            mode={mode}
            companyId={companyId}
            tenantId={tenantId}
            associations={associations}
            onDone={(message) => {
              setFeedback(message);
              reload();
            }}
          />
        ))}
      </ul>
    );
  }
  return (
    <div className="biz-trade-page biz-trade-connections mx-auto flex w-full max-w-7xl flex-col gap-5">
      <BusinessWorkspaceHero icon="members" label="Kết nối doanh nghiệp">
        <PageHeader
          title="Kết nối"
          description="Nhắn tin với đối tác, quản lý danh bạ và phản hồi lời mời."
          breadcrumbs={[{ label: 'Giao thương', to: networkingPaths.home }, { label: 'Kết nối' }]}
          actions={
            <div className="flex flex-wrap gap-2">
              {tenantId ? (
                <Link className={buttonClassName('primary')} to={networkingPaths.directory}>
                  Tìm doanh nghiệp
                </Link>
              ) : null}
            </div>
          }
        />
      </BusinessWorkspaceHero>
      {feedback ? <Alert tone="success">{feedback}</Alert> : null}
      {
        <div
          role="tablist"
          aria-label="Tin nhắn, danh bạ và lời mời"
          className="grid grid-cols-3 border-b border-border"
        >
          <Button
            role="tab"
            aria-selected={messaging}
            variant="ghost"
            className={`rounded-none border-b-2 py-3 ${messaging ? 'border-primary text-primary' : 'border-transparent'}`}

            onClick={() => setParams({})}
          >
            <Icon name="mail" className="h-4 w-4" />
            Tin nhắn
          </Button>
          <Button
            role="tab"
            aria-selected={view === 'contacts'}
            variant="ghost"
            className={`rounded-none border-b-2 py-3 ${view === 'contacts' ? 'border-primary text-primary' : 'border-transparent'}`}

            onClick={() => setParams({ view: 'contacts' })}
          >
            <Icon name="members" className="h-4 w-4" />
            Danh bạ
          </Button>
          <Button
            role="tab"
            aria-selected={view === 'invitations'}
            variant="ghost"
            className={`rounded-none border-b-2 py-3 ${view === 'invitations' ? 'border-primary text-primary' : 'border-transparent'}`}

            onClick={() => setParams({ view: 'invitations' })}
          >
            <Icon name="network" className="h-4 w-4" />
            Lời mời{received.data?.totalCount ? ` · ${received.data.totalCount}` : ''}
          </Button>
        </div>
      }
      {view !== 'invitations' ? (
        <div
          className={
            messaging
              ? 'biz-connection-workspace grid overflow-hidden rounded-2xl border border-border bg-surface md:grid-cols-[22rem_minmax(0,1fr)] [&>section]:rounded-none [&>section]:border-0 [&>section]:shadow-none'
              : ''
          }
        >
          <Panel flush>
            <form onSubmit={search} className="flex flex-wrap items-end gap-3 p-4">
              <div className="min-w-48 flex-1">
                <TextField
                  label="Tìm đối tác"
                  placeholder="Tên hoặc ngành nghề"
                  maxLength={200}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
              </div>
              {associations.length > 1 ? (
                <SelectField
                  label="Hiệp hội"
                  value={query.tenantId}
                  placeholder="Tất cả hiệp hội"
                  options={associations.map((a) => ({ value: a.tenantId, label: a.name }))}
                  onChange={(event) =>
                    setQuery((old) => ({ ...old, tenantId: event.target.value, page: 1 }))
                  }
                />
              ) : null}
              <Button type="submit" variant="outline">
                Tìm
              </Button>
            </form>
            <ResourceView resource={contacts} describe={describeB2B}>
              {(data) => (
                <PagedList
                  page={data}
                  loading={contacts.status === 'loading'}
                  onPage={(page) => setQuery((old) => ({ ...old, page }))}
                  empty={{
                    icon: 'network',
                    title: messaging ? 'Chưa có cuộc trò chuyện' : 'Chưa có đối tác trong danh bạ',
                    description: messaging
                      ? 'Kết nối với doanh nghiệp để bắt đầu nhắn tin.'
                      : 'Tìm doanh nghiệp và gửi lời mời. Đối tác xuất hiện ở đây khi chấp nhận.',
                  }}
                >
                  {(items) => cards(items, messaging ? 'messages' : 'contacts')}
                </PagedList>
              )}
            </ResourceView>
          </Panel>
          {messaging ? (
            <section className="biz-connection-welcome hidden min-h-[30rem] flex-col items-center justify-center gap-4 border-l border-border bg-surface-muted/40 p-8 text-center md:flex">
              <span className="rounded-full bg-primary-subtle p-6 text-primary">
                <Icon name="mail" className="size-10" />
              </span>
              <h2 className="text-xl font-semibold">Cuộc trò chuyện của bạn</h2>
              <p className="max-w-sm text-body text-fg-secondary">
                Chọn một đối tác ở bên trái để xem tin nhắn và tiếp tục trao đổi.
              </p>
              <p className="max-w-sm text-caption text-fg-muted">
                Các cuộc trò chuyện cũ vẫn được giữ khi kết nối kết thúc.
              </p>
            </section>
          ) : null}
        </div>
      ) : (
        <>
          <Panel title="Cần bạn phản hồi" flush>
            <ResourceView resource={received} describe={describeB2B}>
              {(data) => (
                <PagedList
                  page={data}
                  loading={received.status === 'loading'}
                  onPage={setReceivedPage}
                  empty={{ icon: 'network', title: 'Không có lời mời cần phản hồi' }}
                >
                  {(items) => cards(items, 'received')}
                </PagedList>
              )}
            </ResourceView>
          </Panel>
          <Panel title="Bạn đã gửi" flush>
            <ResourceView resource={sent} describe={describeB2B}>
              {(data) => (
                <PagedList
                  page={data}
                  loading={sent.status === 'loading'}
                  onPage={setSentPage}
                  empty={{ icon: 'network', title: 'Chưa có lời mời đang gửi' }}
                >
                  {(items) => cards(items, 'sent')}
                </PagedList>
              )}
            </ResourceView>
          </Panel>
        </>
      )}
    </div>
  );
}

function ConnectionCard({
  connection,
  mode,
  companyId,
  tenantId,
  associations,
  onDone,
  selectedId,
}: {
  connection: ConnectionView;
  mode: 'contacts' | 'received' | 'sent' | 'messages';
  companyId: string;
  tenantId: string;
  associations: readonly { tenantId: string; name: string; membershipStatus: string }[];
  onDone: (message: string) => void;
  selectedId?: string;
}) {
  const [error, setError] = useState<string>();
  const [confirmation, setConfirmation] = useState<'close' | 'block'>();
  const action = useSubmitAction((signal, command: ConnectionCommand) =>
    b2bOwnerApi.transitionConnection(
      companyId,
      connection.connectionId,
      command,
      connection.version,
      signal,
    ),
  );
  async function run(command: ConnectionCommand) {
    setError(undefined);
    const result = await action.run(command);
    if (result.status === 'error') setError(b2bErrorMessage(result.error));
    if (result.status === 'success')
      onDone(
        command === 'accept'
          ? 'Đã thêm đối tác vào danh bạ. Bạn có thể nhắn tin ngay.'
          : command === 'withdraw'
            ? 'Đã rút lời mời.'
            : 'Đã cập nhật kết nối.',
      );
    setConfirmation(undefined);
  }
  const canInteract = associations.some(
    (a) => a.membershipStatus === 'ACTIVE' && connection.tenantIds?.includes(a.tenantId),
  );
  const path = networkingPaths.connection(connection.connectionId);
  const name =
    connection.companyAId.toLowerCase() === companyId.toLowerCase()
      ? connection.companyBName
      : connection.companyAName;
  if (mode === 'messages')
    return (
      <li>
        <Link
          aria-label="Mở tin nhắn"
          to={`${path}?tab=messages`}
          aria-current={selectedId === connection.connectionId ? 'page' : undefined}
          className={`flex items-center gap-3 border-l-4 p-4 transition-colors focus-visible:outline-primary ${selectedId === connection.connectionId ? 'border-primary bg-primary-subtle' : 'border-transparent hover:bg-surface-muted'}`}
        >
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary"
          >
            {(name || 'D').slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-body-lg font-semibold">{name || 'Doanh nghiệp'}</p>
            <p className="mt-1 text-body text-fg-secondary">
              {connection.status === 'BLOCKED'
                ? 'Bạn đã chặn doanh nghiệp này.'
                : connection.status !== 'CONNECTED'
                  ? 'Hiện không thể gửi tin nhắn.'
                  : 'Mở cuộc trò chuyện'}
            </p>
          </div>
          {connection.lastMessageAt ? (
            <span
              className="shrink-0 text-[11px] text-fg-muted"
              title={new Date(connection.lastMessageAt).toLocaleString('vi-VN', {
                timeZone: 'Asia/Ho_Chi_Minh',
              })}
            >
              {new Date(connection.lastMessageAt).toLocaleDateString('vi-VN', {
                timeZone: 'Asia/Ho_Chi_Minh',
                day: 'numeric',
                month: 'numeric',
              })}
            </span>
          ) : null}
        </Link>
      </li>
    );
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-body-lg font-semibold">
            <CompanyName
              tenantId={tenantId}
              companyId={counterpartOf(connection, companyId)}
              name={name}
            />
          </p>
          {connection.partnerIndustries?.length ? (
            <p className="text-body text-fg-secondary">
              {connection.partnerIndustries.map((i) => i.industryName).join(' · ')}
            </p>
          ) : null}
          <p className="text-caption text-fg-muted">
            {associations
              .filter((a) => connection.tenantIds?.includes(a.tenantId))
              .map((a) => a.name)
              .join(' · ')}
          </p>
        </div>
        {mode === 'contacts' && canInteract ? (
          <details className="relative">
            <summary className="cursor-pointer rounded-lg p-3" aria-label="Thao tác với đối tác">
              ⋯
            </summary>
            <div className="absolute right-0 z-10 flex min-w-48 flex-col gap-2 rounded-lg border border-border bg-surface p-3 shadow-lg">
              <Link to={`${path}?tab=meetings`}>Đặt lịch hẹn</Link>
              <Button
                variant="ghost"
                disabled={action.pending}
                onClick={() => setConfirmation('close')}
              >
                Kết thúc kết nối
              </Button>
              <Button
                variant="ghost"
                disabled={action.pending}
                onClick={() => setConfirmation('block')}
              >
                Chặn doanh nghiệp
              </Button>
            </div>
          </details>
        ) : null}
      </div>
      {mode !== 'contacts' ? (
        <p className="text-caption text-fg-secondary">
          {connectionStatus(connection.status).label} · <When value={connection.requestedAt} />
        </p>
      ) : null}
      {connection.requestMessage && mode !== 'contacts' ? (
        <p className="whitespace-pre-wrap text-body">{connection.requestMessage}</p>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="mt-auto flex flex-wrap gap-2">
        {mode === 'contacts' && canInteract ? (
          <Link className={buttonClassName('primary')} to={`${path}?tab=messages`}>
            Nhắn tin
          </Link>
        ) : null}
        {mode === 'received' && canInteract ? (
          <>
            <Button disabled={action.pending} onClick={() => void run('accept')}>
              Chấp nhận
            </Button>
            <Button variant="outline" disabled={action.pending} onClick={() => void run('decline')}>
              Bỏ qua
            </Button>
          </>
        ) : null}
        {mode === 'sent' ? (
          <Button variant="outline" disabled={action.pending} onClick={() => void run('withdraw')}>
            Rút lời mời
          </Button>
        ) : null}
        <Link className={buttonClassName('outline')} to={path}>
          Xem thông tin
        </Link>
      </div>
      <ConfirmDialog
        open={!!confirmation}
        title={confirmation === 'close' ? 'Kết thúc kết nối?' : 'Chặn doanh nghiệp này?'}
        description="Hai bên sẽ không thể tiếp tục nhắn tin."
        confirmLabel={confirmation === 'close' ? 'Kết thúc kết nối' : 'Chặn'}
        busy={action.pending}
        onCancel={() => setConfirmation(undefined)}
        onConfirm={() => (confirmation ? void run(confirmation) : undefined)}
      />
    </li>
  );
}

/** Uses the same participant-scoped, server-filtered inbox as the connection list. */
export function ConversationSidebar({ selectedId }: { selectedId: string }) {
  const { companyId, tenantId } = useOwnerScope();
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState({ keyword: '', page: 1 });
  const resource = useAsyncResource(
    useCallback(
      (signal: AbortSignal) =>
        b2bOwnerApi.connections(
          companyId,
          {
            messaging: true,
            page: query.page,
            pageSize: 20,
            keyword: query.keyword || undefined,
          },
          signal,
        ),
      [companyId, query],
    ),
  );
  return (
    <>
      <div className="shrink-0 space-y-3 border-b border-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Tin nhắn</h2>
          <Link className="text-caption font-medium text-primary" to={networkingPaths.directory}>
            Tìm đối tác
          </Link>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setQuery({ keyword: draft.trim(), page: 1 });
          }}
          className="flex items-end gap-2"
        >
          <div className="min-w-0 flex-1">
            <TextField
              label="Tìm cuộc trò chuyện"
              placeholder="Tên doanh nghiệp"
              maxLength={200}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </div>
          <Button type="submit" variant="outline">
            Tìm
          </Button>
        </form>
        <div className="flex gap-4 text-caption font-medium text-primary">
          <Link to={`${networkingPaths.connections}?view=contacts`}>Danh bạ</Link>
          <Link to={`${networkingPaths.connections}?view=invitations`}>Lời mời</Link>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ResourceView resource={resource} describe={describeB2B}>
          {(data) => (
            <>
              {data.items.length ? (
                <ul>
                  {data.items.map((connection) => (
                    <ConnectionCard
                      key={connection.connectionId}
                      connection={connection}
                      mode="messages"
                      companyId={companyId}
                      tenantId={tenantId}
                      associations={[]}
                      onDone={() => resource.reload()}
                      selectedId={selectedId}
                    />
                  ))}
                </ul>
              ) : (
                <p className="p-4 text-body text-fg-muted">
                  {query.keyword
                    ? 'Không tìm thấy cuộc trò chuyện.'
                    : 'Chưa có cuộc trò chuyện nào khác.'}
                </p>
              )}
              {data.totalCount > data.pageSize ? (
                <div className="flex items-center justify-between gap-2 p-3">
                  <Button
                    variant="ghost"
                    disabled={query.page <= 1}
                    onClick={() => setQuery((old) => ({ ...old, page: old.page - 1 }))}
                  >
                    Trước
                  </Button>
                  <span className="text-caption">
                    {query.page} / {Math.ceil(data.totalCount / data.pageSize)}
                  </span>
                  <Button
                    variant="ghost"
                    disabled={query.page * data.pageSize >= data.totalCount}
                    onClick={() => setQuery((old) => ({ ...old, page: old.page + 1 }))}
                  >
                    Sau
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </ResourceView>
      </div>
    </>
  );
}
