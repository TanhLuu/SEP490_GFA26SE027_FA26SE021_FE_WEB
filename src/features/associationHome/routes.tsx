import type { RouteObject } from 'react-router';

/** Index of `/association`: what the association has to do today. */
export const associationHomeRoutes: RouteObject[] = [
  {
    index: true,
    lazy: async () => ({
      Component: (await import('./pages/AssociationHomePage')).AssociationHomePage,
    }),
  },
];
