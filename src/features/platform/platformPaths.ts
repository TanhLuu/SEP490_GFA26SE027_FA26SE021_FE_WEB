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

export const platformAdminNavigation = [
  { to: platformPaths.home, label: 'Tổng quan', end: true },
  { to: platformPaths.registrations, label: 'Hồ sơ hiệp hội' },
  { to: platformPaths.tenants, label: 'Hiệp hội' },
  { to: platformPaths.plans, label: 'Gói dịch vụ' },
  { to: platformPaths.features, label: 'Tính năng' },
  { to: platformPaths.quotas, label: 'Hạn mức' },
  { to: platformPaths.support, label: 'Hỗ trợ' },
] as const;
