import { apiRequest, notificationPath } from '@/core/api';
import type { InAppNotificationPage } from '../model/notifications';

const ME = '/api/notifications/me' as const;
const e = encodeURIComponent;

/** The signed-in account's in-app inbox; the account always comes from the session, never the URL. */
export const notificationsApi = {
  list: (query: { page: number; pageSize: number; unreadOnly?: boolean }, signal?: AbortSignal) =>
    apiRequest<InAppNotificationPage>(notificationPath(ME), {
      authenticated: true,
      signal,
      query: {
        page: query.page,
        pageSize: query.pageSize,
        unreadOnly: query.unreadOnly ? 'true' : undefined,
      },
    }),
  unreadCount: (signal?: AbortSignal) =>
    apiRequest<{ unreadCount: number }>(notificationPath(`${ME}/unread-count`), {
      authenticated: true,
      signal,
    }),
  /** Idempotent on the server, so replaying after a session refresh is safe. */
  markRead: (notificationId: string) =>
    apiRequest<undefined>(notificationPath(`${ME}/${e(notificationId)}/read`), {
      method: 'POST',
      authenticated: true,
    }),
  markAllRead: () =>
    apiRequest<{ updated: number }>(notificationPath(`${ME}/read-all`), {
      method: 'POST',
      authenticated: true,
    }),
  deleteAll: (before: string) =>
    apiRequest<{ deleted: number }>(notificationPath(ME), {
      method: 'DELETE',
      authenticated: true,
      query: { before },
    }),
};
