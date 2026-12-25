import { Navigate, type RouteObject } from 'react-router';
import { ROLES_PATH } from './model/accessPaths';

/** Super Admin: the platform's own roles, read only. */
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
/** Association access area: Staff and roles are two tabs of one page; old role links open the roles tab. */
export const associationAssignmentRoutes: RouteObject[] = [
  { path: 'access/roles/:roleId?', element: <Navigate to={ROLES_PATH} replace /> },
  {
    path: 'access/staff',
    lazy: async () => ({
      Component: (await import('./pages/AssociationAccessPage')).AssociationAccessPage,
    }),
  },
];
