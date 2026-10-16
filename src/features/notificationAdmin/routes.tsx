import type { RouteObject } from 'react-router';
export const notificationAdministrationRoutes: RouteObject[] = [
  {
    path: 'notifications/firebase',
    lazy: async () => ({
      Component: (await import('./pages/FcmConfigurationPage')).FcmConfigurationPage,
    }),
  },
  {
    path: 'notifications/email',
    lazy: async () => ({
      Component: (await import('./pages/EmailConfigurationPage')).EmailConfigurationPage,
    }),
  },
  {
    path: 'notifications/templates',
    lazy: async () => ({ Component: (await import('./pages/TemplatePages')).TemplateListPage }),
  },
  {
    path: 'notifications/templates/:templateId',
    lazy: async () => ({ Component: (await import('./pages/TemplatePages')).TemplateDetailPage }),
  },
];
