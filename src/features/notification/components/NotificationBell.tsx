import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { HUBS, useHubEvent } from '@/core/realtime';
import { notificationsApi } from '../api/notificationsApi';
import { inboxChanged, onInboxChanged } from '../model/inboxChanges';
import { DeleteAllNotificationsButton } from './DeleteAllNotificationsButton';
import {
  areaRootOf,
  NOTIFICATION_CREATED,
  NOTIFICATION_INBOX_CHANGED,
  notificationTarget,
  type InAppNotification,
  type InAppNotificationPage,
} from '../model/notifications';

export function NotificationBell({ to, count }: { to?: string; count?: number | null }) {
  const { pathname } = useLocation();
  const root = areaRootOf(pathname);
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [inboxData, setInboxData] = useState<InAppNotificationPage | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const pendingLoad = useRef<AbortController | null>(null);

  const unread = count ?? inboxData?.unreadCount ?? 0;
  const label = unread > 0 ? `Thông báo, ${unread} chưa đọc` : 'Thông báo';

  const loadNotifications = useCallback(async (onlyUnread: boolean, signal: AbortSignal) => {
    setLoading(true);
    try {
      const data = await notificationsApi.list(
        { page: 1, pageSize: 10, unreadOnly: onlyUnread },
        signal,
      );
      if (!signal.aborted) setInboxData(data);
    } catch {
      // silent catch for dropdown
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  const reload = useCallback(
    (onlyUnread = unreadOnly) => {
      pendingLoad.current?.abort();
      const controller = new AbortController();
      pendingLoad.current = controller;
      void loadNotifications(onlyUnread, controller.signal);
    },
    [loadNotifications, unreadOnly],
  );
  useEffect(() => () => pendingLoad.current?.abort(), []);

  // Realtime update
  useHubEvent(
    HUBS.notifications,
    NOTIFICATION_CREATED,
    () => {
      if (open) reload();
    },
    {},
    'notification-bell-popover',
  );
  useHubEvent(
    HUBS.notifications,
    NOTIFICATION_INBOX_CHANGED,
    () => {
      if (open) reload();
    },
    {},
    'notification-bell-changes',
  );

  // Synchronize on inbox change (from page or other actions)
  useEffect(() => {
    return onInboxChanged(() => {
      if (open) reload();
    });
  }, [open, reload]);

  // Handle click outside & escape
  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest('[aria-modal="true"]')) return;
      if (busy) return;
      if (bellRef.current && !bellRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, busy]);

  // Mark single notification read
  const markRead = async (item: InAppNotification) => {
    if (item.readAt) return;
    try {
      await notificationsApi.markRead(item.notificationId);
      inboxChanged();
      setInboxData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          unreadCount: Math.max(0, prev.unreadCount - 1),
          items: prev.items.map((it) =>
            it.notificationId === item.notificationId
              ? { ...it, readAt: new Date().toISOString() }
              : it,
          ),
        };
      });
    } catch {
      // ignore
    }
  };

  // Mark all read
  const markAllRead = async () => {
    if (busy || unread === 0) return;
    setBusy(true);
    try {
      await notificationsApi.markAllRead();
      inboxChanged();
      setInboxData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          unreadCount: 0,
          items: prev.items.map((it) => ({
            ...it,
            readAt: it.readAt ?? new Date().toISOString(),
          })),
        };
      });
    } catch {
      // ignore
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={bellRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => {
          if (!open) reload();
          else pendingLoad.current?.abort();
          setOpen(!open);
        }}
        aria-label={label}
        aria-expanded={open}
        title={label}
        className={[
          'relative inline-flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer',
          open
            ? 'bg-blue-50 text-blue-600 shadow-xs'
            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800',
        ].join(' ')}
      >
        <Icon name="bell" className="h-4.5 w-4.5" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 inline-flex min-w-[1.125rem] h-[1.125rem] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-xs ring-2 ring-white"
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Hộp thông báo"
          className="notification-popover absolute top-full right-0 z-50 mt-2 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-xl border border-border bg-surface shadow-2xl sm:w-[22rem]"
        >
          {/* One header row: title, unread count, then icon actions. Esc or a click outside closes. */}
          <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
            <span className="text-sm font-semibold text-fg">Thông báo</span>
            {unread > 0 ? (
              <span className="text-xs text-fg-secondary">· {unread} chưa đọc</span>
            ) : null}
            <div className="ml-auto flex items-center gap-0.5">
              <button
                type="button"
                disabled={busy || unread === 0}
                onClick={() => void markAllRead()}
                aria-label="Đánh dấu tất cả đã đọc"
                title="Đánh dấu tất cả đã đọc"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-fg-muted hover:bg-subtle hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Icon name="check" className="h-4 w-4" />
              </button>
              <DeleteAllNotificationsButton
                compact
                before={inboxData?.asOf}
                disabled={busy || !inboxData || (inboxData.total === 0 && !unreadOnly)}
                onBusyChange={setBusy}
                onDeleted={() => {
                  pendingLoad.current?.abort();
                  setInboxData(null);
                  reload();
                }}
              />
            </div>
          </div>

          <div
            className="flex items-center gap-1 px-3 pt-2"
            role="group"
            aria-label="Lọc thông báo"
          >
            {(
              [
                [false, 'Tất cả'],
                [true, 'Chưa đọc'],
              ] as const
            ).map(([value, text]) => (
              <button
                key={text}
                type="button"
                aria-pressed={unreadOnly === value}
                onClick={() => {
                  setUnreadOnly(value);
                  reload(value);
                }}
                className={[
                  'cursor-pointer rounded-md px-2 py-0.5 text-xs font-medium transition-colors',
                  unreadOnly === value
                    ? 'bg-primary/10 text-primary'
                    : 'text-fg-secondary hover:text-fg',
                ].join(' ')}
              >
                {text}
              </button>
            ))}
          </div>

          <ul className="max-h-[22rem] overflow-y-auto py-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {loading && !inboxData ? (
              <li className="flex items-center justify-center gap-2 py-8 text-xs text-fg-muted">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary" />
                Đang tải thông báo...
              </li>
            ) : !inboxData || inboxData.items.length === 0 ? (
              <li className="py-8 text-center text-xs text-fg-secondary">
                {unreadOnly ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}
              </li>
            ) : (
              inboxData.items.map((item) => {
                const isUnread = !item.readAt;
                const target = notificationTarget(root, item);
                const content = (
                  <>
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${isUnread ? 'bg-primary' : 'bg-transparent'}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-[13px] leading-5 ${isUnread ? 'font-semibold text-fg' : 'text-fg-secondary'}`}
                      >
                        {item.title}
                      </span>
                      <span className="line-clamp-2 text-xs leading-[18px] text-fg-secondary">
                        {item.body}
                      </span>
                      <time
                        dateTime={item.createdAt}
                        className="mt-0.5 block text-[11px] text-fg-muted"
                      >
                        {formatDateTime(item.createdAt)}
                      </time>
                    </span>
                  </>
                );
                return (
                  <li key={item.notificationId} className="group relative flex items-start">
                    {/* The whole row opens the notification and marks it read. */}
                    {target ? (
                      <Link
                        to={target}
                        onClick={() => {
                          void markRead(item);
                          setOpen(false);
                        }}
                        className="flex min-w-0 flex-1 gap-2.5 px-4 py-2.5 pr-10 hover:bg-subtle"
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className="flex min-w-0 flex-1 gap-2.5 px-4 py-2.5 pr-10">{content}</div>
                    )}
                    {isUnread ? (
                      <button
                        type="button"
                        onClick={() => void markRead(item)}
                        aria-label={`Đánh dấu đã đọc: ${item.title}`}
                        title="Đánh dấu đã đọc"
                        className="absolute top-2.5 right-3 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-fg-muted hover:bg-surface hover:text-primary [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100"
                      >
                        <Icon name="check" className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </li>
                );
              })
            )}
          </ul>

          {to ? (
            <Link
              to={to}
              onClick={() => setOpen(false)}
              className="block border-t border-border px-4 py-2.5 text-center text-xs font-semibold text-primary hover:bg-subtle"
            >
              Xem tất cả thông báo
            </Link>
          ) : null}
        </div>
      )}
    </div>
  );
}
