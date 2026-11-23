import type { RouteObject } from 'react-router';
export const accountAdministrationRoutes: RouteObject[] = [
  {
    path: 'accounts',
    lazy: async () => ({
      Component: (await import('./pages/AccountAdministrationPages')).AccountListPage,
    }),
  },
  {
    path: 'accounts/:accountId',
    lazy: async () => ({
      Component: (await import('./pages/AccountAdministrationPages')).AccountDetailPage,
    }),
  },
];
