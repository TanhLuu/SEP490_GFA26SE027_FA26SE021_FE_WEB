import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { HUBS, useHubEvent } from '@/core/realtime';
import { notificationsApi } from '../api/notificationsApi';
import { onInboxChanged } from './inboxChanges';
import { NOTIFICATION_CREATED, NOTIFICATION_INBOX_CHANGED } from './notifications';

/** Fallback refresh while the realtime hub is unavailable. */
const POLL_MS = 60_000;

/**
 * Unread in-app notifications of the signed-in account. Realtime pushes ("NotificationCreated") and
 * same-tab inbox changes re-read the count; so do a page change and coming back to the tab, so a
 * missed push never leaves the badge stale. Polling runs only while the hub is disconnected.
 */
export function useUnreadNotifications(): number | null {
  const { pathname } = useLocation();
  const [count, setCount] = useState<number | null>(null);
  const revision = useRef(0);
  const refresh = useCallback(() => {
    const current = ++revision.current;
    notificationsApi
      .unreadCount()
      .then((result) => {
        if (current === revision.current) setCount(result.unreadCount);
      })
      .catch(() => undefined);
  }, []);
  const connected = useHubEvent(HUBS.notifications, NOTIFICATION_CREATED, refresh, {}, 'inbox');
  useHubEvent(HUBS.notifications, NOTIFICATION_INBOX_CHANGED, refresh, {}, 'inbox-changes');

  useEffect(() => onInboxChanged(refresh), [refresh]);
  // First read, and a re-read on every page change.
  useEffect(() => refresh(), [pathname, refresh]);
  // A re-read when the hub (re)connects, since pushes may have been missed; polling while it is down.
  useEffect(() => {
    if (connected) {
      refresh();
      return;
    }
    const timer = window.setInterval(refresh, POLL_MS);
    return () => window.clearInterval(timer);
  }, [connected, refresh]);
  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('focus', visible);
    return () => {
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('focus', visible);
    };
  }, [refresh]);

  return count;
}
