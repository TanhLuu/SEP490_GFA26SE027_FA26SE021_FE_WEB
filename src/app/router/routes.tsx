import type { RouteObject } from 'react-router';
import { accountRoutes } from '@/features/account';
import { authGuestRoutes, authPublicRoutes } from '@/features/auth';
import { PublicLayout } from '@/layouts/PublicLayout';
import { SuperAdminLayout } from '@/layouts/SuperAdminLayout';
import { AppEntry, GuestOnly, RequireAuth, RequireSystemRole } from './guards';
import { surfacePaths } from './landing';
import { NotFoundPage, RouteErrorPage, SuperAdminLandingPlaceholder } from './statusPages';

/**
 * Composition only: each feature owns its route list; this file decides layout and guard placement.
 * Association and Business surfaces are added when IAM can resolve them (see docs/AUTH-FLOW.md).
 */
export const appRoutes: RouteObject[] = [
  {
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <AppEntry /> },
      {
        element: <PublicLayout />,
        children: [
          { element: <GuestOnly />, children: authGuestRoutes },
          ...authPublicRoutes,
          { element: <RequireAuth />, children: accountRoutes },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <RequireSystemRole role="SUPER_ADMIN" />,
            children: [
              {
                path: surfacePaths.superAdmin,
                element: <SuperAdminLayout />,
                children: [{ index: true, element: <SuperAdminLandingPlaceholder /> }],
              },
            ],
          },
        ],
      },
    ],
  },
];
