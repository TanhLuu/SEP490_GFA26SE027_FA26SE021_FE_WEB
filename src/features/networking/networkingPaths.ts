const e = encodeURIComponent;

/** BUSINESS_OWNER B2B routes (`/business/networking/*`). */
export const networkingPaths = {
  productCategories: '/admin/product-categories',
  home: '/business/networking',
  directory: '/business/networking/companies',
  company: (id: string) => `/business/networking/companies/${e(id)}`,
  needs: '/business/networking/needs',
  need: (id: string) => `/business/networking/needs/${e(id)}`,
  myNeeds: '/business/networking/my-needs',
  forYou: '/business/networking/needs/for-you',
  newNeed: '/business/networking/my-needs/new',
  myNeed: (id: string) => `/business/networking/my-needs/${e(id)}`,
  editNeed: (id: string) => `/business/networking/my-needs/${e(id)}/edit`,
  introductions: '/business/networking/introductions',
  connections: '/business/networking/connections',
  connection: (id: string) => `/business/networking/connections/${e(id)}`,
  meetings: '/business/networking/meetings',
  meeting: (id: string) => `/business/networking/meetings/${e(id)}`,
  cards: '/business/networking/cards',
  history: '/business/networking/history',
} as const;
