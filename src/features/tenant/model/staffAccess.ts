/** CUSTOM navigation for existing permission-aware sections; downstream authority is final. */
const SECTIONS: readonly [string, readonly string[]][] = [
  ['/association/profile', ['TENANT_PROFILE_READ', 'TENANT_BRANDING_READ']],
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
export function staffCanOpen(target: string, permissions: readonly string[]): boolean {
  const [path = '', search = ''] = target.split('?');
  if (path === '/association' || path === '/association/') return true;
  // The payout account decides where the association's money goes: Association Admin only.
  if (path === '/association/billing' && new URLSearchParams(search).get('tab') === 'receiving')
    return false;
  if (path === '/association/billing' || path.startsWith('/association/billing/'))
    return permissions.includes('BILLING_INVOICE_READ');
  const section = SECTIONS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  return !!section && section[1].some((permission) => permissions.includes(permission));
}
