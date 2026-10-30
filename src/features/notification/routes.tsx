import type { RouteObject } from 'react-router';

/** `<area>/inbox` in every role area: the signed-in account's in-app notifications. */
export const notificationInboxRoutes: RouteObject[] = [
  {
    path: 'inbox',
    lazy: async () => ({
      Component: (await import('./pages/NotificationsPage')).NotificationsPage,
    }),
  },
];
