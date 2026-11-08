import type { RouteObject } from 'react-router';
import { Navigate } from 'react-router';
/** The old list pages are tabs of the members page now; saved links open the right tab. */
const toTab = (path: string, tab?: string, area = 'association'): RouteObject => ({
  path,
  element: <Navigate to={`/${area}/memberships${tab ? `?tab=${tab}` : ''}`} replace />,
});
function detail(path: string, association = false): RouteObject {
  return {
    path,
    lazy: async () => {
      const { MemberDetailPage } = await import('./pages/MemberDetailPage');
      return { Component: () => <MemberDetailPage association={association} /> };
    },
  };
}
function application(path: string, association = false): RouteObject {
  return {
    path,
    lazy: async () => {
      const { ApplicationDetailPage } = await import('./pages/ApplicationDetailPage');
      return { Component: () => <ApplicationDetailPage association={association} /> };
    },
  };
}
export const membershipOwnerRoutes: RouteObject[] = [
  {
    path: 'payments/membership/:id/history',
    lazy: async () => ({
      Component: (await import('./pages/MembershipPaymentHistoryPage'))
        .MembershipPaymentHistoryPage,
    }),
  },
  {
    path: 'payments/membership/:id',
    lazy: async () => ({
      Component: (await import('./pages/ScopedPaymentPage')).ScopedPaymentPage,
    }),
  },
  {
    path: 'memberships',
    lazy: async () => ({
      Component: (await import('./pages/BusinessMembershipsPage')).BusinessMembershipsPage,
    }),
  },
  detail('memberships/:id'),
  toTab('membership-invitations', 'invitations', 'business'),
  toTab('membership-applications', 'applications', 'business'),
  {
    path: 'membership-applications/new',
    lazy: async () => ({
      Component: (await import('./pages/MembershipLists')).ApplicationCreatePage,
    }),
  },
  application('membership-applications/:id'),
];
export const membershipAssociationRoutes: RouteObject[] = [
  {
    path: 'membership-packages',
    lazy: async () => ({
      Component: (await import('./pages/MembershipPackagesPage')).MembershipPackagesPage,
    }),
  },
  {
    path: 'memberships',
    lazy: async () => ({
      Component: (await import('./pages/AssociationMembersPage')).AssociationMembersPage,
    }),
  },
  detail('memberships/:id', true),
  application('membership-applications/:id', true),
  toTab('membership-applications', 'applications'),
  toTab('membership-invitations', 'invitations'),
  {
    path: 'membership-promotions',
    element: <Navigate to="/association/membership-packages?tab=promotions" replace />,
  },
];
