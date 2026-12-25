import { apiRequest, iamPath, type HttpMethod, type RequestContext } from '@/core/api';
import type { EffectivePermissionsDto, ScopeType } from '@/core/auth';
import type { ServerPage } from '@/shared/types/serverRecords';
export interface Scope {
  type: ScopeType;
  id: string | null;
}
export interface Role {
  roleId: string;
  code: string;
  name: string;
  description: string | null;
  roleType: 'SYSTEM' | 'CUSTOM';
  ownerScopeType: 'PLATFORM' | 'TENANT' | 'COMPANY';
  ownerScopeId: string | null;
  status: string;
  version: number;
  /** Accounts currently holding the role (role list and role detail). */
  activeHolders?: number | null;
}
export interface Permission {
  code: string;
  name: string;
  description: string | null;
  serviceName: string;
  isCustomAssignable: boolean;
  allowedScopes: ScopeType[];
  status: string;
}
export interface Assignment {
  accountName?: string | null;
  accountEmail?: string | null;
  roleName?: string | null;
  /** Staff lists only: SYSTEM is the association administrator. */
  roleType?: Role['roleType'] | null;
  revokedByAccountName?: string | null;
  assignmentId: string;
  accountId: string;
  roleId: string;
  targetScopeType: ScopeType;
  targetScopeId: string | null;
  status: string;
  effectiveFrom: string;
  expiresAt: string | null;
  revokedAt: string | null;
  revokedByAccountId: string | null;
  revokeReason: string | null;
  grantSourceType: string;
  version: number;
  /** Includes a temporary password issued after MFA recovery. */
  awaitingFirstPassword?: boolean | null;
  canUpdateStaffEmail?: boolean;
  /** Staff lists only: the sign-in account itself; the platform can lock it while the role stays. */
  accountStatus?: string | null;
}
const iam = (path: string) => iamPath(`/api/${path}`);
const readIam = <T>(
  path: string,
  signal?: AbortSignal,
  query?: Record<string, string | number | undefined | null>,
) => apiRequest<T>(iam(path), { authenticated: true, signal, query });
const writeIam = <T>(
  path: string,
  method: HttpMethod,
  body: unknown,
  context: RequestContext = {},
) => apiRequest<T>(iam(path), { method, body, authenticated: true, ...context });
const scopeQuery = (scope: Scope) => ({ scopeType: scope.type, scopeId: scope.id });
const targetScope = (scope: Scope) => ({ targetScopeType: scope.type, targetScopeId: scope.id });
export const liveAuthority = (scope: Scope, signal?: AbortSignal) =>
  readIam<EffectivePermissionsDto>('accounts/me/permissions', signal, scopeQuery(scope));
export const permissionsFor = (scope: Scope, signal?: AbortSignal) =>
  readIam<Permission[]>('permissions', signal, scopeQuery(scope));
export const listRoles = (scope: Scope, page: number, pageSize: number, signal?: AbortSignal) =>
  readIam<ServerPage<Role>>('roles', signal, {
    ownerScopeType: scope.type,
    ownerScopeId: scope.id,
    page,
    pageSize,
  });
export type GovernanceRole = 'SUPER_ADMIN' | 'ASSOCIATION_ADMIN';
export function provenAuthority(
  dto: EffectivePermissionsDto | null,
  scope: Scope,
  requiredRole: GovernanceRole = 'SUPER_ADMIN',
) {
  return (
    !!dto &&
    dto.scopeType === scope.type &&
    (dto.scopeId?.toLowerCase() ?? null) === (scope.id?.toLowerCase() ?? null) &&
    dto.roles.some((r) => r.type === 'SYSTEM' && r.code === requiredRole)
  );
}
/** Kept for the association administrator: managing Staff, the audit log, the platform plan and live usage. */
const ADMIN_ONLY = [
  'iam.permissions.read',
  'iam.roles.read',
  'iam.roles.manage',
  'iam.role_permissions.manage',
  'iam.role_assignments.read',
  'iam.role_assignments.manage',
  'INSIGHTS_AUDIT_READ',
  'INSIGHTS_EXPORT',
  'TENANT_SUBSCRIPTION_MANAGE',
  'TENANT_USAGE_READ',
];
export const customDelegable = (p: Permission, scope: ScopeType) =>
  p.status === 'ACTIVE' &&
  p.isCustomAssignable &&
  p.allowedScopes.includes(scope) &&
  !ADMIN_ONLY.includes(p.code);

export interface StaffAccountResult {
  accountId: string;
  assignmentId: string;
  emailSent: boolean;
}
export interface StaffAccountDetail {
  accountId: string;
  displayName: string;
  email: string;
  phone: string | null;
  accountStatus: string;
  createdAt: string;
  createdByName: string | null;
  /** Still signing in with the emailed temporary password. */
  awaitingFirstPassword: boolean;
  lastSignInAt: string | null;
  /** Roles held in this association, oldest first. */
  assignments: Assignment[];
  /** What the current (or last) role allows. */
  permissions: Permission[];
}
type Query = Record<string, string | number | undefined | null>;

export const roleApi = {
  get: (roleId: string, signal?: AbortSignal) => readIam<Role>(`roles/${roleId}`, signal),
  permissions: (roleId: string, signal?: AbortSignal) =>
    readIam<Permission[]>(`roles/${roleId}/permissions`, signal),
  create: (role: Record<string, unknown>, context?: RequestContext) =>
    writeIam<Role>('roles', 'POST', role, context),
  update: (roleId: string, body: Record<string, unknown>, context?: RequestContext) =>
    writeIam<Role>(`roles/${roleId}`, 'PATCH', body, context),
  setPermissions: (
    roleId: string,
    permissionCodes: string[],
    version: number,
    context?: RequestContext,
  ) => writeIam<Role>(`roles/${roleId}/permissions`, 'PUT', { permissionCodes, version }, context),
  setActive: (roleId: string, active: boolean, version: number, context?: RequestContext) =>
    writeIam(`roles/${roleId}/${active ? 'activate' : 'deactivate'}`, 'POST', { version }, context),
};

export const staffApi = {
  list: (scope: Scope, query: Query, signal?: AbortSignal) =>
    readIam<ServerPage<Assignment>>('staff-accounts', signal, { ...targetScope(scope), ...query }),
  get: (accountId: string, scope: Scope, signal?: AbortSignal) =>
    readIam<StaffAccountDetail>(`staff-accounts/${accountId}`, signal, targetScope(scope)),
  create: (body: Record<string, unknown>, context?: RequestContext) =>
    writeIam<StaffAccountResult>('staff-accounts', 'POST', body, context),
  reissueTemporaryPassword: (accountId: string, scope: Scope, context?: RequestContext) =>
    writeIam<StaffAccountResult>(
      `staff-accounts/${accountId}/temporary-password`,
      'POST',
      targetScope(scope),
      context,
    ),
  /** Removes a lost second factor; a temporary password goes to the Staff member's current email. */
  resetMfa: (accountId: string, reason: string, scope: Scope, context?: RequestContext) =>
    writeIam<StaffAccountResult>(
      `staff-accounts/${accountId}/mfa/reset`,
      'POST',
      { reason, ...targetScope(scope) },
      context,
    ),
  reinstate: (accountId: string, roleId: string, scope: Scope, context?: RequestContext) =>
    writeIam(
      `staff-accounts/${accountId}/reinstate`,
      'POST',
      { roleId, ...targetScope(scope) },
      context,
    ),
  /** Moves the Staff member to another role in one step; `version` is that of the current assignment. */
  changeRole: (
    accountId: string,
    assignmentId: string,
    roleId: string,
    version: number,
    scope: Scope,
    context?: RequestContext,
  ) =>
    writeIam<Assignment>(
      `staff-accounts/${accountId}/role`,
      'PUT',
      { assignmentId, roleId, version, ...targetScope(scope) },
      context,
    ),
  /** Corrects the e-mail while the temporary password is still in use; a new temporary password goes to the new address. */
  updateEmail: (accountId: string, email: string, scope: Scope, context?: RequestContext) =>
    writeIam<StaffAccountResult>(
      `staff-accounts/${accountId}/email`,
      'PUT',
      { email, ...targetScope(scope) },
      context,
    ),
  revokeAssignment: (
    assignmentId: string,
    version: number,
    reason: string,
    context?: RequestContext,
  ) => writeIam(`role-assignments/${assignmentId}/revoke`, 'POST', { version, reason }, context),
};
