import { apiRequest, iamPath } from '@/core/api';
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
}
export interface Invitation {
  invitationId: string;
  inviterAccountId: string;
  inviteeEmail: string;
  roleId: string;
  targetScopeType: ScopeType;
  targetScopeId: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  acceptedByAccountId: string | null;
  acceptedAt: string | null;
  cancelledAt: string | null;
  version: number;
}
export const iam = (path: string) => iamPath(`/api/${path}`);
export const readIam = <T>(
  path: string,
  signal?: AbortSignal,
  query?: Record<string, string | number | undefined | null>,
) => apiRequest<T>(iam(path), { authenticated: true, signal, query });
export const scopeQuery = (scope: Scope) => ({ scopeType: scope.type, scopeId: scope.id });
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
export const customDelegable = (p: Permission, scope: ScopeType) =>
  p.status === 'ACTIVE' &&
  p.isCustomAssignable &&
  p.allowedScopes.includes(scope) &&
  !['iam.roles.manage', 'iam.role_permissions.manage'].includes(p.code);

export async function loadCustomDelegation(
  scope: Scope,
  roleId: string,
  signal?: AbortSignal,
  requiredRole: GovernanceRole = 'SUPER_ADMIN',
) {
  const [role, permissions] = await Promise.all([
    readIam<Role>(`roles/${roleId}`, signal),
    readIam<Permission[]>(`roles/${roleId}/permissions`, signal),
  ]);
  const owner: Scope = { type: role.ownerScopeType, id: role.ownerScopeId };
  const [authority, targetAuthority] = await Promise.all([
    liveAuthority(owner, signal),
    liveAuthority(scope, signal),
  ]);
  const allowed =
    role.roleType === 'CUSTOM' &&
    role.status === 'ACTIVE' &&
    role.ownerScopeType === 'TENANT' &&
    (scope.type === 'UNIT' ||
      (scope.type === 'TENANT' && role.ownerScopeId?.toLowerCase() === scope.id?.toLowerCase())) &&
    provenAuthority(authority, owner, requiredRole) &&
    provenAuthority(targetAuthority, scope, requiredRole) &&
    authority.permissions.includes('iam.role_assignments.manage') &&
    targetAuthority.permissions.includes('iam.role_assignments.manage') &&
    permissions.every(
      (p) =>
        customDelegable(p, 'TENANT') &&
        p.allowedScopes.includes(scope.type) &&
        authority.permissions.includes(p.code) &&
        targetAuthority.permissions.includes(p.code),
    );
  return { role, permissions, authority, targetAuthority, owner, allowed };
}
