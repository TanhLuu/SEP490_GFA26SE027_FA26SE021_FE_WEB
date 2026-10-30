import { useCallback, useEffect, useState } from 'react';
import { HUBS, useHubEvent } from '@/core/realtime';
import { notificationsApi } from '../api/notificationsApi';
import { onInboxChanged } from '../model/inboxChanges';
import { NOTIFICATION_CREATED } from '../model/notifications';

/** Fallback refresh while the realtime hub is unavailable. */
const POLL_MS = 60_000;

/**
 * Unread in-app notifications of the signed-in account. Realtime pushes ("NotificationCreated") and
 * same-tab inbox changes re-read the count; polling runs only while the hub is disconnected.
 */
export function useUnreadNotifications(): number | null {
  const [count, setCount] = useState<number | null>(null);
  const refresh = useCallback(() => {
    notificationsApi
      .unreadCount()
      .then((result) => setCount(result.unreadCount))
      .catch(() => undefined);
  }, []);
  const connected = useHubEvent(HUBS.notifications, NOTIFICATION_CREATED, refresh, {}, 'inbox');

  useEffect(() => onInboxChanged(refresh), [refresh]);
  // Initial read, and a re-read whenever the hub (re)connects, since pushes may have been missed.
  useEffect(() => {
    refresh();
    if (connected) return;
    const timer = window.setInterval(refresh, POLL_MS);
    return () => window.clearInterval(timer);
  }, [connected, refresh]);

  return count;
}
