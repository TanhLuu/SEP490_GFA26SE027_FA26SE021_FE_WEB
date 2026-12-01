/** The only three BizConnect SYSTEM roles (see AGENTS.md, Roles). */
export const SYSTEM_ROLES = ['SUPER_ADMIN', 'ASSOCIATION_ADMIN', 'BUSINESS_OWNER'] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];

/** IAM `ScopeType` enum. */
export type ScopeType = 'PLATFORM' | 'TENANT' | 'COMPANY';

/** The only scope each SYSTEM role can be assigned at (IAM `ScopeRules.SystemCompatible`). */
export const SYSTEM_ROLE_SCOPE: Readonly<Record<SystemRole, ScopeType>> = {
  SUPER_ADMIN: 'PLATFORM',
  ASSOCIATION_ADMIN: 'TENANT',
  BUSINESS_OWNER: 'COMPANY',
};

/** Effective role entry as returned by IAM `GET /api/accounts/me/permissions`. */
export interface EffectiveRole {
  code: string;
  type: string;
  /** Display name; an association names its own (CUSTOM) roles. */
  name?: string | null;
}

/**
 * True when IAM reports the SYSTEM role among the effective roles of the evaluated scope.
 * Custom (tenant-owned) role codes are opaque data and are never matched here.
 */
export function hasSystemRole(roles: readonly EffectiveRole[], role: SystemRole): boolean {
  return roles.some((entry) => entry.type === 'SYSTEM' && entry.code === role);
}
