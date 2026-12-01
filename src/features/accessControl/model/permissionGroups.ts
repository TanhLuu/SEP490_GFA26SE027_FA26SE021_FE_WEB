import type { Permission } from '../api/governanceApi';

/** Association permissions grouped by the object they act on; codes stay separate in IAM. */
const GROUPS: ReadonlyArray<readonly [label: string, prefixes: readonly string[]]> = [
  ['Tin tức', ['COMMUNITY_CONTENT_']],
  ['Sự kiện', ['COMMUNITY_EVENT_']],
  ['Khảo sát', ['COMMUNITY_SURVEY_']],
  ['Biểu quyết', ['COMMUNITY_VOTING_']],
  // Reserved to the Association Admin (staff cannot be given them); shown when viewing that system role.
  ['Nhật ký & xuất dữ liệu', ['INSIGHTS_AUDIT_READ', 'INSIGHTS_EXPORT']],
  ['Phân tích hội viên', ['INSIGHTS_']],
  ['Hóa đơn', ['BILLING_']],
  ['Hồ sơ & thương hiệu', ['TENANT_PROFILE_', 'TENANT_BRANDING_']],
  ['Gói nền tảng', ['TENANT_SUBSCRIPTION_', 'TENANT_FEATURE_', 'TENANT_QUOTA_', 'TENANT_USAGE_']],
  ['Hỗ trợ', ['TENANT_SUPPORT_']],
  // Reserved to the Association Admin; shown when viewing that system role.
  ['Nhân sự & phân quyền', ['iam.']],
];
const OTHER = 'Quyền khác';

export interface PermissionGroup {
  label: string;
  permissions: Permission[];
}

/** Groups in a fixed order; inside a group, "Xem…" comes first so the reading right leads. */
export function groupPermissions(permissions: readonly Permission[]): PermissionGroup[] {
  const groups = new Map<string, Permission[]>();
  for (const [label] of GROUPS) groups.set(label, []);
  groups.set(OTHER, []);
  for (const permission of permissions) {
    const label =
      GROUPS.find(([, prefixes]) => prefixes.some((p) => permission.code.startsWith(p)))?.[0] ??
      OTHER;
    groups.set(label, [...(groups.get(label) ?? []), permission]);
  }
  const primary = new Set(Object.values(REQUIRED_READ));
  const rank = (code: string) => (primary.has(code) ? 0 : code.endsWith('_READ') ? 1 : 2);
  return [...groups]
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({
      label,
      permissions: [...items].sort((a, b) => rank(a.code) - rank(b.code)),
    }));
}

/** Any action on an object needs seeing that object first. */
const REQUIRED_READ: Readonly<Record<string, string>> = {
  COMMUNITY_CONTENT_MANAGE: 'COMMUNITY_CONTENT_READ',
  COMMUNITY_EVENT_ATTENDANCE_READ: 'COMMUNITY_EVENT_READ',
  COMMUNITY_EVENT_CHECKIN: 'COMMUNITY_EVENT_READ',
  COMMUNITY_EVENT_MANAGE: 'COMMUNITY_EVENT_READ',
  COMMUNITY_EVENT_REGISTER: 'COMMUNITY_EVENT_READ',
  COMMUNITY_SURVEY_MANAGE: 'COMMUNITY_SURVEY_READ',
  COMMUNITY_SURVEY_RESPOND: 'COMMUNITY_SURVEY_READ',
  COMMUNITY_VOTING_CAST: 'COMMUNITY_VOTING_READ',
  COMMUNITY_VOTING_MANAGE: 'COMMUNITY_VOTING_READ',
  INSIGHTS_FINANCIAL_READ: 'INSIGHTS_REPORT_READ',
  TENANT_PROFILE_UPDATE: 'TENANT_PROFILE_READ',
  TENANT_BRANDING_UPDATE: 'TENANT_BRANDING_READ',
  TENANT_SUBSCRIPTION_MANAGE: 'TENANT_SUBSCRIPTION_READ',
  TENANT_SUPPORT_CREATE: 'TENANT_SUPPORT_READ',
};

/** The "Xem" permission an action depends on; other `X_MANAGE` / `X_UPDATE` fall back to `X_READ`. */
export function requiredRead(code: string): string | null {
  if (REQUIRED_READ[code]) return REQUIRED_READ[code];
  const match = /^(.*)_(MANAGE|UPDATE)$/.exec(code);
  return match ? `${match[1]}_READ` : null;
}
