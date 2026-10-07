/** ASSOCIATION_ADMIN workspace routes inside the `/association` application area. */
export const tenantPaths = {
  home: '/association',
  profile: '/association/profile',
  branding: '/association/branding',
  settings: '/association/settings',
  subscription: '/association/subscription',
  usage: '/association/usage',
  support: '/association/support',
  supportRequest: (id: string) => `/association/support/${encodeURIComponent(id)}`,
  export: '/association/export',
} as const;

export const tenantNavigation = [
  { to: tenantPaths.home, label: 'Tổng quan', end: true },
  { to: tenantPaths.profile, label: 'Hồ sơ' },
  { to: tenantPaths.branding, label: 'Nhận diện' },
  { to: tenantPaths.settings, label: 'Cấu hình' },
  { to: tenantPaths.subscription, label: 'Gói & thanh toán' },
  { to: tenantPaths.usage, label: 'Hạn mức' },
  { to: tenantPaths.support, label: 'Hỗ trợ' },
  { to: tenantPaths.export, label: 'Xuất dữ liệu' },
] as const;
