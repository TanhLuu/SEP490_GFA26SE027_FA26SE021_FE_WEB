/** ASSOCIATION_ADMIN workspace routes inside the `/association` application area. */
export const tenantPaths = {
  home: '/association',
  profile: '/association/profile',
  branding: '/association/branding',
  settings: '/association/settings',
  subscription: '/association/subscription',
  subscriptionDetail: (id: string) => `/association/subscription/${encodeURIComponent(id)}`,
  usage: '/association/usage',
  support: '/association/support',
  supportRequest: (id: string) => `/association/support/${encodeURIComponent(id)}`,
  export: '/association/export',
  exportDetail: (id: string) => `/association/export/${encodeURIComponent(id)}`,
} as const;
