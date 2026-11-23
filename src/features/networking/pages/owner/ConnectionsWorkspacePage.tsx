import { useCallback, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useBusinessAssociations, PagedList, ResourceView } from '@/features/community';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

import {
  Alert,
  Button,
  buttonClassName,
  Icon,
  PageHeader,
  Panel,
  SelectField,
  TextField,
} from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';

import type { ConnectionView } from '../../model/contracts';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import { networkingPaths } from '../../networkingPaths';
import { BusinessWorkspaceHero } from '@/shared/ui/BusinessWorkspaceHero';
import { ConnectionCard } from '../../components/ConnectionListParts';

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
