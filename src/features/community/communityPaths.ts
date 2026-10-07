const e = encodeURIComponent;

/** Association management routes (`/association/community/*`). */
export const communityAdminPaths = {
  home: '/association/community',
  content: '/association/community/content',
  categories: '/association/community/content/categories',
  newArticle: '/association/community/content/new',
  article: (id: string) => `/association/community/content/${e(id)}`,
  editArticle: (id: string) => `/association/community/content/${e(id)}/edit`,
  surveys: '/association/community/surveys',
  newSurvey: '/association/community/surveys/new',
  survey: (id: string) => `/association/community/surveys/${e(id)}`,
  editSurvey: (id: string) => `/association/community/surveys/${e(id)}/edit`,
  voting: '/association/community/voting',
  newVoting: '/association/community/voting/new',
  votingSession: (id: string) => `/association/community/voting/${e(id)}`,
  editVoting: (id: string) => `/association/community/voting/${e(id)}/edit`,
  events: '/association/community/events',
  newEvent: '/association/community/events/new',
  planEvent: '/association/community/events/plan',
  event: (id: string) => `/association/community/events/${e(id)}`,
  editEvent: (id: string) => `/association/community/events/${e(id)}/edit`,
  attendees: (id: string) => `/association/community/events/${e(id)}/attendees`,
} as const;

/** Business Owner participation routes (`/business/community/*`). */
export const communityMemberPaths = {
  home: '/business/community',
  news: '/business/community/news',
  article: (id: string) => `/business/community/news/${e(id)}`,
  surveys: '/business/community/surveys',
  survey: (id: string) => `/business/community/surveys/${e(id)}`,
  voting: '/business/community/voting',
  votingSession: (id: string) => `/business/community/voting/${e(id)}`,
  events: '/business/community/events',
  event: (id: string) => `/business/community/events/${e(id)}`,
} as const;
