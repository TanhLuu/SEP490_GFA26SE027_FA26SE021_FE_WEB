import type { RouteObject } from 'react-router';
export const staffInvitationRoutes: RouteObject[] = [
  {
    path: 'access/invitations',
    lazy: async () => ({ Component: (await import('./pages/InvitationPages')).InvitationListPage }),
  },
  {
    path: 'access/invitations/:invitationId',
    lazy: async () => ({
      Component: (await import('./pages/InvitationPages')).InvitationDetailPage,
    }),
  },
];
