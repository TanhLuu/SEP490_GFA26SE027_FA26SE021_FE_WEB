import type { RouteObject } from 'react-router';
import { Navigate } from 'react-router';
/** The old list pages are tabs of the members page now; saved links open the right tab. */
const toTab = (path: string, tab?: string): RouteObject => ({
  path,
  element: <Navigate to={`/association/memberships${tab ? `?tab=${tab}` : ''}`} replace />,
});
const detail = (path: string): RouteObject => ({
  path,
  lazy: async () => ({ Component: (await import('./pages/MemberDetailPage')).MemberDetailPage }),
});
const application = (path: string): RouteObject => ({
  path,
  lazy: async () => ({
    Component: (await import('./pages/ApplicationDetailPage')).ApplicationDetailPage,
  }),
});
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
  detail('memberships/:id'),
  application('membership-applications/:id'),
  toTab('membership-applications', 'applications'),
  toTab('membership-invitations', 'invitations'),
  {
    path: 'membership-promotions',
    element: <Navigate to="/association/membership-packages?tab=promotions" replace />,
  },
];
