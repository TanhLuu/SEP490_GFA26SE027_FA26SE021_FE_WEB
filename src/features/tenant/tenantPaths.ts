/** ASSOCIATION_ADMIN workspace routes inside the `/association` application area. */
export const tenantPaths = {
  home: '/association',
  profile: '/association/profile',
  legalDocuments: '/association/legal-documents',
  settings: '/association/settings',
  aiDocuments: '/association/settings?tab=documents',
  subscription: '/association/subscription',
  subscriptionDetail: (id: string) => `/association/subscription/${encodeURIComponent(id)}`,
  usage: '/association/usage',
  support: '/association/support',
  supportRequest: (id: string) => `/association/support/${encodeURIComponent(id)}`,
} as const;
