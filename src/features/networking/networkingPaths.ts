const e = encodeURIComponent;

/** BUSINESS_OWNER B2B routes (`/business/networking/*`). */
export const networkingPaths = {
  home: '/business/networking',
  directory: '/business/networking/companies',
  company: (id: string) => `/business/networking/companies/${e(id)}`,
  needs: '/business/networking/needs',
  need: (id: string) => `/business/networking/needs/${e(id)}`,
  myNeeds: '/business/networking/my-needs',
  newNeed: '/business/networking/my-needs/new',
  myNeed: (id: string) => `/business/networking/my-needs/${e(id)}`,
  editNeed: (id: string) => `/business/networking/my-needs/${e(id)}/edit`,
  opportunities: '/business/networking/opportunities',
  opportunity: (id: string) => `/business/networking/opportunities/${e(id)}`,
  invitations: '/business/networking/invitations',
  saved: '/business/networking/saved',
  introductions: '/business/networking/introductions',
  connections: '/business/networking/connections',
  connection: (id: string) => `/business/networking/connections/${e(id)}`,
  meetings: '/business/networking/meetings',
  meeting: (id: string) => `/business/networking/meetings/${e(id)}`,
  cards: '/business/networking/cards',
  history: '/business/networking/history',
} as const;

/** Association trade-promotion routes (`/association/trade/*`). */
export const tradeAdminPaths = {
  opportunities: '/association/trade/opportunities',
  newOpportunity: '/association/trade/opportunities/new',
  opportunity: (id: string) => `/association/trade/opportunities/${e(id)}`,
  editOpportunity: (id: string) => `/association/trade/opportunities/${e(id)}/edit`,
  introductions: '/association/trade/introductions',
} as const;
