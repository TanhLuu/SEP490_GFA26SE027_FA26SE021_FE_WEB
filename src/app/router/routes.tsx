import { ScopeGate, CapabilityHome } from '@/features/company/pages/CapabilityPages';
import type { ReactElement } from 'react';
import type { RouteObject } from 'react-router';
import type { SystemRole } from '@/core/permissions';
import { accountRoutes } from '@/features/account';
import { authGuestRoutes, authPublicRoutes } from '@/features/auth';
import {
  companyApplicantRoutes,
  companyPublicRoutes,
  companyOwnerRoutes,
  companyAdminRoutes,
} from '@/features/company/routes';
import { membershipOwnerRoutes, membershipAssociationRoutes } from '@/features/membership/routes';
import { paymentOwnerRoutes, paymentAssociationRoutes } from '@/features/payment/routes';
import { LandingPage } from '@/features/landing';
import { AssociationLayout } from '@/layouts/AssociationLayout';
import { BusinessLayout } from '@/layouts/BusinessLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { SuperAdminLayout } from '@/layouts/SuperAdminLayout';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { AppEntry, GuestOnly, RequireAuth, RequireSystemRole } from './guards';
import { surfacePaths } from './landing';
import { NotFoundPage, RouteErrorPage } from './statusPages';

/**
 * One role application area: `<root>/*` behind RequireSystemRole. Each area's features will add
 * their own child routes here (exported from the feature, like authGuestRoutes / accountRoutes).
 */
function applicationArea(role: SystemRole, layout: ReactElement): RouteObject {
  return {
    element: <RequireSystemRole role={role} />,
    children: [
      {
        path: surfacePaths[role],
        element: layout,
        children: [
          ...(role === 'SUPER_ADMIN'
            ? [{ index: true, element: <CapabilityHome admin /> }, ...companyAdminRoutes]
            : [
                {
                  element: <ScopeGate type={role === 'BUSINESS_OWNER' ? 'COMPANY' : 'TENANT'} />,
                  children: [
                    {
                      index: true,
                      element: <CapabilityHome association={role === 'ASSOCIATION_ADMIN'} />,
                    },
                    ...(role === 'BUSINESS_OWNER'
                      ? [...companyOwnerRoutes, ...membershipOwnerRoutes, ...paymentOwnerRoutes]
                      : [...membershipAssociationRoutes, ...paymentAssociationRoutes]),
                  ],
                },
              ]),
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
          ...companyPublicRoutes,
          { element: <RequireAuth />, children: [...accountRoutes, ...companyApplicantRoutes] },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          applicationArea('SUPER_ADMIN', <SuperAdminLayout />),
          applicationArea('ASSOCIATION_ADMIN', <AssociationLayout />),
          applicationArea('BUSINESS_OWNER', <BusinessLayout />),
        ],
      },
    ],
  },
];
