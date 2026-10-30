import { Navigate, type RouteObject } from 'react-router';
export const accessGovernanceRoutes: RouteObject[] = [
  {
    path: 'access/roles',
    lazy: async () => ({ Component: (await import('./pages/RolePages')).RoleListPage }),
  },
  {
    path: 'access/roles/:roleId',
    lazy: async () => ({ Component: (await import('./pages/RolePages')).RoleDetailPage }),
  },
];
/** Association access area: roles plus the Staff page (accounts created with a temporary password). */
export const associationAssignmentRoutes: RouteObject[] = [
  ...accessGovernanceRoutes.filter((route) => route.path !== 'access/roles'),
  { path: 'access/roles', element: <Navigate to="/association/access/staff?tab=roles" replace /> },
  {
    path: 'access/staff',
    lazy: async () => ({
      Component: (await import('./pages/AssociationAccessPage')).AssociationAccessPage,
    }),
  },
];
