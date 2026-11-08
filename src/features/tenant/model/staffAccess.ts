/** CUSTOM navigation for existing permission-aware sections; downstream authority is final. */
const SECTIONS: readonly [string, readonly string[]][] = [
  ['/association/profile', ['TENANT_PROFILE_READ', 'TENANT_BRANDING_READ']],
  ['/association/legal-documents', ['TENANT_PROFILE_READ']],
  ['/association/settings', ['TENANT_FEATURE_READ']],
  ['/association/subscription', ['TENANT_SUBSCRIPTION_READ']],
  ['/association/usage', ['TENANT_QUOTA_READ', 'TENANT_USAGE_READ']],
  ['/association/support', ['TENANT_SUPPORT_READ']],
  ['/association/community/content', ['COMMUNITY_CONTENT_READ']],
  ['/association/community/notices', ['COMMUNITY_CONTENT_MANAGE']],
  ['/association/community/surveys', ['COMMUNITY_SURVEY_READ']],
  ['/association/community/voting', ['COMMUNITY_VOTING_READ']],
  ['/association/community/events', ['COMMUNITY_EVENT_READ']],
  ['/association/insights/engagement', ['INSIGHTS_REPORT_READ']],
  ['/association/insights/audit', ['INSIGHTS_AUDIT_READ']],
  ['/association/insights/reports', ['INSIGHTS_REPORT_READ', 'INSIGHTS_FINANCIAL_READ']],
];
export function staffCanOpen(path: string, permissions: readonly string[]): boolean {
  if (path === '/association' || path === '/association/') return true;
  if (path === '/association/billing')
    return ['TENANT_SUBSCRIPTION_READ', 'TENANT_QUOTA_READ', 'TENANT_USAGE_READ'].some(
      (permission) => permissions.includes(permission),
    );
  const section = SECTIONS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  return !!section && section[1].some((permission) => permissions.includes(permission));
}
