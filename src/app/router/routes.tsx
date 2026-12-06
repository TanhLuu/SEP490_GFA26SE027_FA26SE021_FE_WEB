import type { ReactElement } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import type { SystemRole } from '@/core/permissions';
import { accountRoutes } from '@/features/account/routes';
import { AccountAreaLayout } from '@/layouts/AccountAreaLayout';
import { accountAdministrationRoutes } from '@/features/adminAccounts/routes';
import {
  accessGovernanceRoutes,
  associationAssignmentRoutes,
} from '@/features/accessControl/routes';
import { GovernanceLayout } from '@/features/accessControl';
import { notificationAdministrationRoutes } from '@/features/notificationAdmin/routes';
import { notificationInboxRoutes } from '@/features/notification/routes';
import { financeOperationsRoutes } from '@/features/financeOperations/routes';
import { associationOnboardingRoutes } from '@/features/associationOnboarding/routes';
import { authGuestRoutes, authPublicRoutes } from '@/features/auth/routes';
import { associationHomeRoutes } from '@/features/associationHome/routes';
import { CommunityAuthorityScope } from '@/features/community';
import { communityAssociationRoutes } from '@/features/community/routes';
import { ScopeGate } from '@/features/company';
import { companyAdminRoutes, companyPublicRoutes } from '@/features/company/routes';
import { eventAssociationRoutes } from '@/features/community/eventRoutes';
import { insightsAdminRoutes, insightsAssociationRoutes } from '@/features/insights/routes';
import { networkingAdminRoutes } from '@/features/networking/routes';
import { HomePage } from '@/features/landing';
import { membershipAssociationRoutes } from '@/features/membership/routes';
import { paymentAssociationRoutes, paymentReturnRoutes } from '@/features/payment/routes';
import { platformAdminRoutes } from '@/features/platformAdmin/routes';
import { subscriptionAssociationRoutes } from '@/features/subscription/routes';
import { tenantWorkspaceRoutes } from '@/features/tenant/routes';
import { AssociationLayout } from '@/layouts/AssociationLayout';
import { AssociationOnboardingLayout } from '@/layouts/AssociationOnboardingLayout';
import { PaymentReturnLayout } from '@/layouts/PaymentReturnLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { SuperAdminLayout } from '@/layouts/SuperAdminLayout';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { AppEntry, GuestOnly, MobileAppOnly, RequireAuth, RequireSystemRole } from './guards';
import { MOBILE_APP_ONLY_PATH, surfacePaths } from './landing';
import { NotFoundPage, RouteErrorPage } from './statusPages';
import { RouteMetadata } from './RouteMetadata';
import { seoHandle } from '@/core/seo/routeSeo';

/**
 * One role application area: `<root>/*` behind RequireSystemRole. Each area's features contribute
 * their child routes (exported from the feature, like authGuestRoutes / accountRoutes).
 */
function applicationArea(
  role: SystemRole,
  layout: ReactElement,
  areaRoutes: RouteObject[],
): RouteObject {
  return {
    element: <RequireSystemRole role={role} />,
    children: [
      {
        path: surfacePaths[role],
        element: layout,
        children: [
          ...areaRoutes,
          ...notificationInboxRoutes,
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  };
}

/**
 * SUPER_ADMIN (`/admin`): Platform & Tenant administration and Company registration review, plus
 * identity governance, notification and finance operations. The governance pages stay inside
 * GovernanceLayout, which re-confirms SUPER_ADMIN at PLATFORM with IAM and provides their authority.
 */
const superAdminRoutes: RouteObject[] = [
  ...platformAdminRoutes,
  ...companyAdminRoutes,
  ...networkingAdminRoutes,
  {
    element: <GovernanceLayout />,
    children: [
      ...accountAdministrationRoutes,
      ...accessGovernanceRoutes,
      ...notificationAdministrationRoutes,
      ...financeOperationsRoutes,
      ...insightsAdminRoutes,
    ],
  },
];

/**
 * ASSOCIATION_ADMIN (`/association`): every page needs the IAM-confirmed TENANT scope. Tenant
 * workspace (index, profile, subscription, …) plus membership administration and tenant billing.
 */
const associationRoutes: RouteObject[] = [
  {
    element: <ScopeGate type="TENANT" />,
    children: [
      ...associationHomeRoutes,
      ...tenantWorkspaceRoutes,
      ...subscriptionAssociationRoutes,
      ...associationAssignmentRoutes,
      ...membershipAssociationRoutes,
      {
        path: 'ai-documents',
        element: <Navigate to="/association/settings?tab=documents" replace />,
      },
      ...paymentAssociationRoutes,
      {
        element: <CommunityAuthorityScope />,
        children: [
          ...communityAssociationRoutes,
          ...eventAssociationRoutes,
          ...insightsAssociationRoutes,
        ],
      },
    ],
  },
];

/**
 * Composition only: features own their route lists; this file decides layouts and guard placement.
 *   /                      HomePage: main BizConnect introduction (public portals have their own router)
 *   /app                   AppEntry: resolves the signed-in account's area (or /login)
 *   /login, …              PublicLayout (guest-only or public); businesses use the mobile app only
 *   /public/companies/:id  PublicLayout — public Company profile
 *   /platform-plans, /association-registration/**  AssociationOnboardingLayout (authenticated)
 *   /payment/return|cancel PaymentReturnLayout — PayOS return, signed in or not (mobile payers)
 *   /mobile-app-only        signs a business session out: businesses use the mobile app
 *   /account/**             AccountAreaLayout — keeps the account's workspace shell
 *   /admin/*               SuperAdminLayout   (SUPER_ADMIN)
 *   /association/*         AssociationLayout  (ASSOCIATION_ADMIN)
 */
export const appRoutes: RouteObject[] = [
  {
    element: <RouteMetadata />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage />, handle: seoHandle('page') },
      { path: APP_ENTRY_PATH, element: <AppEntry /> },
      {
        path: MOBILE_APP_ONLY_PATH,
        element: <MobileAppOnly />,
        handle: seoHandle({
          title: 'Dùng ứng dụng BizConnect',
          description: 'Doanh nghiệp sử dụng BizConnect trên ứng dụng Android.',
        }),
      },
      { element: <PaymentReturnLayout />, children: paymentReturnRoutes },
      {
        element: <PublicLayout />,
        children: [
          { element: <GuestOnly />, children: authGuestRoutes },
          ...authPublicRoutes,
          ...companyPublicRoutes,
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { element: <AssociationOnboardingLayout />, children: associationOnboardingRoutes },
          {
            element: <AccountAreaLayout />,
            children: accountRoutes,
          },
          applicationArea('SUPER_ADMIN', <SuperAdminLayout />, superAdminRoutes),
          applicationArea('ASSOCIATION_ADMIN', <AssociationLayout />, associationRoutes),
        ],
      },
      {
        path: '*',
        element: <NotFoundPage standalone />,
        handle: seoHandle({
          title: 'Không tìm thấy trang',
          description: 'Trang bạn tìm không tồn tại trên BizConnect.',
        }),
      },
    ],
  },
];
