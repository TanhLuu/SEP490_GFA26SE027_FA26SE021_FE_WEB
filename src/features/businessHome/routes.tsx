import type { RouteObject } from 'react-router';

/** Index of `/business`: the business owner's dashboard. */
export const businessHomeRoutes: RouteObject[] = [
  {
    index: true,
    lazy: async () => ({ Component: (await import('./pages/BusinessHomePage')).BusinessHomePage }),
  },
];
