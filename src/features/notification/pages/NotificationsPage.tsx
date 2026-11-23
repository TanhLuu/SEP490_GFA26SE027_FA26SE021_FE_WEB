import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { HUBS, useHubEvent } from '@/core/realtime';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  TEXT_LINK_CLASS,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { notificationsApi } from '../api/notificationsApi';
import { inboxChanged } from '../model/inboxChanges';
import {
  areaRootOf,
  NOTIFICATION_CREATED,
  notificationTarget,
  type InAppNotification,
} from '../model/notifications';

const PAGE_SIZE = 20;

/** `<area>/inbox`: the signed-in account's in-app notifications (every role area). */
export function NotificationsPage() {
  const { pathname } = useLocation();
  const root = areaRootOf(pathname);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);
  const loader = useCallback(
    (signal: AbortSignal) =>
      notificationsApi.list({ page, pageSize: PAGE_SIZE, unreadOnly }, signal),
    [page, unreadOnly],
  );
  const inbox = useAsyncResource(loader);
  const { reload } = inbox;
  useHubEvent(HUBS.notifications, NOTIFICATION_CREATED, reload, {}, 'inbox-page');

  const markRead = useCallback(
    async (item: InAppNotification) => {
      if (item.readAt) return;
      setActionFailed(false);
      try {
        await notificationsApi.markRead(item.notificationId);
        inboxChanged();
        reload();
      } catch {
        setActionFailed(true);
      }
    },
    [reload],
  );

  const markAllRead = async () => {
    setBusy(true);
    setActionFailed(false);
    try {
      await notificationsApi.markAllRead();
      inboxChanged();
      reload();
    } catch {
      setActionFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const data = inbox.data;
  return (
    <ManagementWorkspace
      category="Hộp thư của tôi"
      icon="bell"
      header={
        <>
          <PageHeader
            title="Thông báo"
            description="Thông báo về hội viên, gia hạn và sự kiện. Thông báo mới hiển thị ngay khi có kết nối realtime."
            actions={
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  aria-pressed={unreadOnly}
                  onClick={() => {
                    setUnreadOnly((value) => !value);
                    setPage(1);
                  }}
                >
                  {unreadOnly ? 'Hiện tất cả' : 'Chỉ chưa đọc'}
                </Button>
                <Button
                  variant="primary"
                  disabled={busy || !data || data.unreadCount === 0}
                  onClick={() => void markAllRead()}
                >
                  Đánh dấu tất cả đã đọc
                </Button>
              </div>
            }
          />
        </>
      }
      feedback={
        <>
          {actionFailed ? (
            <p role="alert" className="text-body text-danger">
              Không cập nhật được trạng thái đã đọc. Vui lòng thử lại.
            </p>
          ) : null}
        </>
      }
    >
      <Panel>
        {inbox.status === 'error' && !data ? (
          <ErrorBlock error={inbox.error} onRetry={reload} />
        ) : !data ? (
          <LoadingBlock label="Đang tải thông báo…" />
        ) : data.items.length === 0 ? (
          <EmptyBlock
            icon="bell"
            title={unreadOnly ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo'}
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border" aria-label="Danh sách thông báo">
            {data.items.map((item) => (
              <li key={item.notificationId}>
                <NotificationRow
                  item={item}
                  target={notificationTarget(root, item)}
                  onRead={markRead}
                />
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {data && data.total > PAGE_SIZE ? (
        <Pagination
          page={data.page}
          totalPages={Math.max(1, Math.ceil(data.total / data.pageSize))}
          totalCount={data.total}
          disabled={inbox.status === 'loading'}
          onPageChange={setPage}
        />
      ) : null}
    </ManagementWorkspace>
  );
}

function NotificationRow({
  item,
  target,
  onRead,
}: {
  item: InAppNotification;
  target: string | null;
  onRead: (item: InAppNotification) => Promise<void>;
}) {
  const unread = !item.readAt;
  return (
    <article className="flex items-start gap-3 py-4">
      <span
        aria-hidden="true"
        className={`mt-2 h-2 w-2 shrink-0 rounded-pill ${unread ? 'bg-primary' : 'bg-transparent'}`}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className={`text-body ${unread ? 'font-semibold text-fg' : 'text-fg-secondary'}`}>
          {unread ? <span className="sr-only">Chưa đọc: </span> : null}
          {item.title}
        </h2>
        <p className="text-body text-fg-secondary">{item.body}</p>
        <div className="flex flex-wrap items-center gap-3 text-caption text-fg-muted">
          <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
          {target ? (
            <Link className={TEXT_LINK_CLASS} to={target} onClick={() => void onRead(item)}>
              Xem chi tiết
            </Link>
          ) : null}
          {unread ? (
            <button type="button" className={TEXT_LINK_CLASS} onClick={() => void onRead(item)}>
              Đánh dấu đã đọc
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
