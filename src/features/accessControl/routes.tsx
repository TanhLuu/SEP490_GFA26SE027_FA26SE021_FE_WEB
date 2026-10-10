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
  {
    path: 'access/permissions',
    lazy: async () => ({ Component: (await import('./pages/RolePages')).PermissionCatalogPage }),
  },
];
export const associationAssignmentRoutes: RouteObject[] = [
  ...accessGovernanceRoutes,
  {
    path: 'access/assignments',
    lazy: async () => ({ Component: (await import('./pages/AssignmentPage')).AssignmentPage }),
  },
];
