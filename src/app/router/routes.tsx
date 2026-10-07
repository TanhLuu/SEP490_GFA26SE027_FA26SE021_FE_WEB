import type { ReactElement } from 'react';
import type { RouteObject } from 'react-router';
import type { SystemRole } from '@/core/permissions';
import { accountRoutes } from '@/features/account';
import { accountAdministrationRoutes } from '@/features/adminAccounts/routes';
import { accessGovernanceRoutes } from '@/features/accessControl/routes';
import {
  GovernanceHome,
  GovernanceLayout,
} from '@/features/accessControl/components/GovernanceLayout';
import { staffInvitationRoutes } from '@/features/staffInvitations/routes';
import { notificationAdministrationRoutes } from '@/features/notificationAdmin/routes';
import { financeOperationsRoutes } from '@/features/financeOperations/routes';
import { authGuestRoutes, authPublicRoutes } from '@/features/auth';
import { LandingPage } from '@/features/landing';
import { AssociationLayout } from '@/layouts/AssociationLayout';
import { BusinessLayout } from '@/layouts/BusinessLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { SuperAdminLayout } from '@/layouts/SuperAdminLayout';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { AppEntry, GuestOnly, RequireAuth, RequireSystemRole } from './guards';
import { surfacePaths } from './landing';
import { AreaHomePlaceholder, NotFoundPage, RouteErrorPage } from './statusPages';

/**
 * One role application area: `<root>/*` behind RequireSystemRole. Each area's features will add
 * their own child routes here (exported from the feature, like authGuestRoutes / accountRoutes).
 */
function applicationArea(role: SystemRole, layout: ReactElement, homeTitle: string): RouteObject {
  return {
    element: <RequireSystemRole role={role} />,
    children: [
      {
        path: surfacePaths[role],
        element: layout,
        children: [
          ...(role === 'SUPER_ADMIN'
            ? [
                {
                  element: <GovernanceLayout />,
                  children: [
                    { index: true, element: <GovernanceHome /> },
                    ...accountAdministrationRoutes,
                    ...accessGovernanceRoutes,
                    ...staffInvitationRoutes,
                    ...notificationAdministrationRoutes,
                    ...financeOperationsRoutes,
                  ],
                },
              ]
            : [{ index: true, element: <AreaHomePlaceholder title={homeTitle} /> }]),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  };
}

/**
 * Composition only: features own their route lists; this file decides layouts and guard placement.
 *   /                      LandingPage (public introduction, session-aware CTAs)
 *   /app                   AppEntry: resolves the signed-in account's area (or /login)
 *   /login, /register, …   PublicLayout (guest-only or public)
 *   /account               PublicLayout, authenticated — neutral self-service and context fallback
 *   /admin/*               SuperAdminLayout   (SUPER_ADMIN)
 *   /association/*         AssociationLayout  (ASSOCIATION_ADMIN)
 *   /business/*            BusinessLayout     (BUSINESS_OWNER)
 */
export const appRoutes: RouteObject[] = [
  {
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: APP_ENTRY_PATH, element: <AppEntry /> },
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
          applicationArea('SUPER_ADMIN', <SuperAdminLayout />, 'Khu vực quản trị nền tảng'),
          applicationArea('ASSOCIATION_ADMIN', <AssociationLayout />, 'Khu vực hiệp hội'),
          applicationArea('BUSINESS_OWNER', <BusinessLayout />, 'Khu vực doanh nghiệp'),
        ],
      },
    ],
  },
];
