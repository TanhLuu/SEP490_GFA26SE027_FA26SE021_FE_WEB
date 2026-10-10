import type { ReactElement } from 'react';
import type { RouteObject } from 'react-router';
import type { SystemRole } from '@/core/permissions';
import { accountRoutes } from '@/features/account';
import { accountAdministrationRoutes } from '@/features/adminAccounts/routes';
import { accessGovernanceRoutes, associationAssignmentRoutes } from '@/features/accessControl/routes';
import { GovernanceLayout } from '@/features/accessControl/components/GovernanceLayout';
import { staffInvitationRoutes } from '@/features/staffInvitations/routes';
import { notificationAdministrationRoutes } from '@/features/notificationAdmin/routes';
import { financeOperationsRoutes } from '@/features/financeOperations/routes';
import { associationOnboardingRoutes } from '@/features/associationOnboarding';
import { authGuestRoutes, authPublicRoutes } from '@/features/auth';
import {
  BusinessCommunityScope,
  CommunityAuthorityScope,
} from '@/features/community/components/CommunityScopes';
import { communityAssociationRoutes, communityOwnerRoutes } from '@/features/community/routes';
import { CapabilityHome, ScopeGate } from '@/features/company/pages/CapabilityPages';
import {
  companyAdminRoutes,
  companyApplicantRoutes,
  companyOwnerRoutes,
  companyPublicRoutes,
} from '@/features/company/routes';
import { eventAssociationRoutes, eventOwnerRoutes } from '@/features/event/routes';
import { insightsAdminRoutes, insightsAssociationRoutes } from '@/features/insights/routes';
import { networkingAssociationRoutes, networkingOwnerRoutes } from '@/features/networking/routes';
import { LandingPage } from '@/features/landing';
import { membershipAssociationRoutes, membershipOwnerRoutes } from '@/features/membership/routes';
import { paymentAssociationRoutes, paymentOwnerRoutes } from '@/features/payment/routes';
import { platformAdminRoutes } from '@/features/platform/routes';
import { tenantWorkspaceRoutes } from '@/features/tenant/routes';
import { AssociationLayout } from '@/layouts/AssociationLayout';
import { BusinessLayout } from '@/layouts/BusinessLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { SuperAdminLayout } from '@/layouts/SuperAdminLayout';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { AppEntry, GuestOnly, RequireAuth, RequireSystemRole } from './guards';
import { surfacePaths } from './landing';
import { NotFoundPage, RouteErrorPage } from './statusPages';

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
        children: [...areaRoutes, { path: '*', element: <NotFoundPage /> }],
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
      ...tenantWorkspaceRoutes,
      ...staffInvitationRoutes,
      ...associationAssignmentRoutes,
      ...membershipAssociationRoutes,
      ...paymentAssociationRoutes,
      {
        element: <CommunityAuthorityScope />,
        children: [
          ...communityAssociationRoutes,
          ...eventAssociationRoutes,
          ...networkingAssociationRoutes,
          ...insightsAssociationRoutes,
        ],
      },
    ],
  },
];

/** BUSINESS_OWNER (`/business`): every page needs the IAM-confirmed COMPANY scope. */
const businessRoutes: RouteObject[] = [
  {
    element: <ScopeGate type="COMPANY" />,
    children: [
      { index: true, element: <CapabilityHome /> },
      ...companyOwnerRoutes,
      ...membershipOwnerRoutes,
      ...paymentOwnerRoutes,
      {
        element: <BusinessCommunityScope />,
        children: [...communityOwnerRoutes, ...eventOwnerRoutes, ...networkingOwnerRoutes],
      },
    ],
  },
];

/**
 * Composition only: features own their route lists; this file decides layouts and guard placement.
 *   /                      LandingPage (public introduction, session-aware CTAs)
 *   /app                   AppEntry: resolves the signed-in account's area (or /login)
 *   /login, /register, …   PublicLayout (guest-only or public)
 *   /public/companies/:id  PublicLayout — public Company profile
 *   /account, /platform-plans, /association-registration/**, /business-registration/**,
 *   /company-access, /membership-access
 *                          PublicLayout, authenticated — self-service, applicants, scope checks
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
          {
            element: <RequireAuth />,
            children: [...associationOnboardingRoutes, ...companyApplicantRoutes],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          ...accountRoutes,
          applicationArea('SUPER_ADMIN', <SuperAdminLayout />, superAdminRoutes),
          applicationArea('ASSOCIATION_ADMIN', <AssociationLayout />, associationRoutes),
          applicationArea('BUSINESS_OWNER', <BusinessLayout />, businessRoutes),
        ],
      },
    ],
  },
];
