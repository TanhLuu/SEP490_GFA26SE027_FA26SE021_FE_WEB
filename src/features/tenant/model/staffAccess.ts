/** CUSTOM navigation for existing permission-aware sections; downstream authority is final. */
const SECTIONS: readonly [string, readonly string[]][] = [
  ['/association/profile', ['TENANT_PROFILE_READ', 'TENANT_BRANDING_READ']],
  ['/association/settings', ['TENANT_FEATURE_CONFIGURE']],
  ['/association/subscription', ['TENANT_SUBSCRIPTION_READ']],
  ['/association/usage', ['TENANT_QUOTA_READ', 'TENANT_USAGE_READ']],
  ['/association/support', ['TENANT_SUPPORT_READ']],
  ['/association/community/content', ['COMMUNITY_CONTENT_READ']],
  ['/association/community/surveys', ['COMMUNITY_SURVEY_READ']],
  ['/association/community/voting', ['COMMUNITY_VOTING_READ']],
  ['/association/community/events', ['COMMUNITY_EVENT_READ']],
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
