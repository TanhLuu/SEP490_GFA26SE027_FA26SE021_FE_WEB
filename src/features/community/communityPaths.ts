const e = encodeURIComponent;

/** Association management routes (`/association/community/*`). */
export const communityAdminPaths = {
  content: '/association/community/content',
  newArticle: '/association/community/content/new',
  article: (id: string) => `/association/community/content/${e(id)}`,
  editArticle: (id: string) => `/association/community/content/${e(id)}/edit`,
  notices: '/association/community/notices',
  newNotice: '/association/community/notices/new',
  notice: (id: string) => `/association/community/notices/${e(id)}`,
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
  event: (id: string) => `/association/community/events/${e(id)}`,
  editEvent: (id: string) => `/association/community/events/${e(id)}/edit`,
  attendees: (id: string) => `/association/community/events/${e(id)}/attendees`,
  /** The fee-refund tab of the attendees page (cancelled paid event). */
  feeRefunds: (id: string) => `/association/community/events/${e(id)}/attendees?tab=refunds`,
} as const;
