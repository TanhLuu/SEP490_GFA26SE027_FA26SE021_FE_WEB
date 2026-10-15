import type { RouteObject } from 'react-router';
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
  ...accessGovernanceRoutes,
  {
    path: 'access/staff',
    lazy: async () => ({ Component: (await import('./pages/StaffPage')).StaffPage }),
  },
];
