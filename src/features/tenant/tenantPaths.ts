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
