import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { LifecycleActions, ResourceView, When } from '@/features/community';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { buttonClassName, DetailList, FormDialog, Icon, StatusBadge } from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import { CompanyName } from '../../components/NetworkingUi';
import { describeB2B, useCompanyName, useOwnerScope } from '../../model/ownerScope';
import { type ConnectionDetailView, type ConnectionView } from '../../model/contracts';
import {
  b2bErrorMessage,
  CONNECTION_SOURCE_LABELS,
  connectionStatus,
  counterpartOf,
  isVersionConflict,
} from '../../model/b2bModel';
import { networkingPaths } from '../../networkingPaths';

import { ConversationSidebar } from '../../components/ConnectionListParts';
import { POLL_MS, ConversationPanel } from '../../components/ConnectionConversation';
import { MeetingTab } from '../../components/ConnectionMeeting';
import { connectionActions } from '../../model/connectionActions';
export { ConnectionListPage } from './ConnectionsWorkspacePage';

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
