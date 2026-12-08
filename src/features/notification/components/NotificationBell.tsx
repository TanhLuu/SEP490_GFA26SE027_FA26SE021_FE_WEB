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

export function NotificationBell({ count }: { to?: string; count?: number | null }) {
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
          style={{ backgroundColor: '#ffffff', opacity: 1 }}
          className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] max-w-sm sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-2xl z-50 overflow-hidden"
        >
          {/* Header */}
          <div
            style={{ backgroundColor: '#ffffff' }}
            className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-white"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900">Thông báo</span>
              {unread > 0 && (
                <span className="rounded-full bg-blue-50 border border-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-600">
                  {unread} mới
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void markAllRead()}
                  className="text-[11px] font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer disabled:opacity-50"
                >
                  Đọc tất cả
                </button>
              )}
              <DeleteAllNotificationsButton
                before={inboxData?.asOf}
                disabled={busy || !inboxData || (inboxData.total === 0 && !unreadOnly)}
                onBusyChange={setBusy}
                onDeleted={() => {
                  pendingLoad.current?.abort();
                  setInboxData(null);
                  reload();
                }}
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Đóng"
              >
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div
            style={{ backgroundColor: '#f8fafc' }}
            className="flex items-center gap-1 border-b border-slate-100 px-3 py-2 bg-slate-50"
          >
            <button
              type="button"
              onClick={() => {
                setUnreadOnly(false);
                reload(false);
              }}
              className={[
                'rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                !unreadOnly
                  ? 'bg-white text-slate-900 font-semibold shadow-xs'
                  : 'text-slate-500 hover:text-slate-800',
              ].join(' ')}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => {
                setUnreadOnly(true);
                reload(true);
              }}
              className={[
                'rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                unreadOnly
                  ? 'bg-white text-slate-900 font-semibold shadow-xs'
                  : 'text-slate-500 hover:text-slate-800',
              ].join(' ')}
            >
              Chưa đọc
            </button>
          </div>

          {/* Notifications List */}
          <div
            style={{ backgroundColor: '#ffffff' }}
            className="max-h-80 overflow-y-auto divide-y divide-slate-100 bg-white no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {loading && !inboxData ? (
              <div className="flex flex-col items-center justify-center py-10 text-slate-400 gap-2">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
                <span className="text-xs">Đang tải thông báo...</span>
              </div>
            ) : !inboxData || inboxData.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-50 text-slate-400 mb-2">
                  <Icon name="bell" className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700">
                  {unreadOnly ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Các thông báo mới về hoạt động sẽ xuất hiện tại đây
                </p>
              </div>
            ) : (
              inboxData.items.map((item) => {
                const isUnread = !item.readAt;
                const target = notificationTarget(root, item);
                return (
                  <div
                    key={item.notificationId}
                    style={{ backgroundColor: isUnread ? '#f8faff' : '#ffffff' }}
                    className={[
                      'group flex items-start gap-3 p-3 transition-colors',
                      isUnread ? 'hover:bg-blue-50/50' : 'hover:bg-slate-50',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'mt-1.5 h-2 w-2 shrink-0 rounded-full transition-colors',
                        isUnread ? 'bg-blue-600' : 'bg-transparent',
                      ].join(' ')}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={[
                          'text-xs leading-snug',
                          isUnread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700',
                        ].join(' ')}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2 mt-0.5">
                        {item.body}
                      </p>
                      <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-400">
                        <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                        <div className="flex items-center gap-2">
                          {target && (
                            <Link
                              to={target}
                              onClick={() => {
                                void markRead(item);
                                setOpen(false);
                              }}
                              className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
                            >
                              Xem chi tiết
                            </Link>
                          )}
                          {isUnread && (
                            <button
                              type="button"
                              onClick={() => void markRead(item)}
                              className="font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              Đã đọc
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
