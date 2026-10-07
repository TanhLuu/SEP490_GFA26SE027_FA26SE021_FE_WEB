const enc = encodeURIComponent;

/** SUPER_ADMIN routes inside the `/admin` application area. */
export const platformPaths = {
  home: '/admin',
  registrations: '/admin/association-registrations',
  registration: (id: string) => `/admin/association-registrations/${enc(id)}`,
  plans: '/admin/platform/plans',
  plan: (planId: string) => `/admin/platform/plans/${enc(planId)}`,
  features: '/admin/platform/features',
  quotas: '/admin/platform/quotas',
  tenants: '/admin/tenants',
  tenant: (tenantId: string) => `/admin/tenants/${enc(tenantId)}`,
  support: '/admin/support-requests',
  supportRequest: (id: string) => `/admin/support-requests/${enc(id)}`,
} as const;
