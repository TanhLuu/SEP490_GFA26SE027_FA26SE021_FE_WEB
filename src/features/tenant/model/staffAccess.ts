/** CUSTOM navigation for existing permission-aware sections; downstream authority is final. */
const SECTIONS: readonly [string, readonly string[]][] = [
  ['/association/community/content', ['COMMUNITY_CONTENT_READ']],
  ['/association/community/surveys', ['COMMUNITY_SURVEY_READ']],
  ['/association/community/voting', ['COMMUNITY_VOTING_READ']],
  ['/association/community/events', ['COMMUNITY_EVENT_READ']],
  [
    '/association/community',
    [
      'COMMUNITY_CONTENT_READ',
      'COMMUNITY_SURVEY_READ',
      'COMMUNITY_VOTING_READ',
      'COMMUNITY_EVENT_READ',
    ],
  ],
  ['/association/trade/opportunities', ['B2B_OPPORTUNITY_MANAGE']],
  ['/association/trade/introductions', ['B2B_INTRODUCTION_MANAGE']],
  ['/association/insights/engagement', ['INSIGHTS_REPORT_READ']],
  ['/association/insights/audit', ['INSIGHTS_AUDIT_READ']],
  [
    '/association/insights',
    ['INSIGHTS_REPORT_READ', 'INSIGHTS_FINANCIAL_READ', 'INSIGHTS_AUDIT_READ'],
  ],
];
export function staffCanOpen(path: string, permissions: readonly string[]): boolean {
  if (path === '/association' || path === '/association/') return true;
  const section = SECTIONS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  return !!section && section[1].some((permission) => permissions.includes(permission));
}
