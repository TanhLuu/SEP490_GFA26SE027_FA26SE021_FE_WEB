import { isAppError } from '@/core/errors';
import { hasSystemRole, SYSTEM_ROLE_SCOPE, SYSTEM_ROLES } from '@/core/permissions';
import type { IamSessionApi } from './iamSessionApi';
import type { AccessContext, AccountProfileDto, EffectivePermissionsDto } from './types';

export const UNRESOLVED_ACCESS: AccessContext = Object.freeze({ status: 'unresolved' });

/** Resolves the signed-in account's application context. The single seam for IAM discovery. */
export type AccessContextResolver = () => Promise<AccessContext>;

const SYSTEM_ROLE_LABELS = {
  SUPER_ADMIN: 'Quản trị nền tảng',
  ASSOCIATION_ADMIN: 'Quản trị hiệp hội',
  BUSINESS_OWNER: 'Chủ doanh nghiệp',
} as const;

/** Name of a system role as people read it. */
export function systemRoleLabel(role: string): string {
  return (SYSTEM_ROLE_LABELS as Record<string, string | undefined>)[role] ?? role;
}

/** The signed-in account's role as people read it; staff see the name their association gave the role. */
export function accessRoleLabel(accessContext: AccessContext): string | null {
  if (accessContext.status !== 'resolved') return null;
  if (accessContext.role === 'CUSTOM') return accessContext.roleName || 'Nhân sự hiệp hội';
  return SYSTEM_ROLE_LABELS[accessContext.role] ?? null;
}

/** A business account, before or after its company is approved. Businesses use the mobile app only. */
export function isBusinessAccess(accessContext: AccessContext): boolean {
  return accessContext.status !== 'unresolved' && accessContext.role === 'BUSINESS_OWNER';
}

/**
 * Maps one IAM effective-permissions answer to an access context. A SYSTEM role only counts when it is
 * the role assignable at the evaluated scope type, so the scope recorded is the one IAM evaluated.
 */
export function accessContextFromEffectivePermissions(dto: EffectivePermissionsDto): AccessContext {
  const role = SYSTEM_ROLES.find(
    (candidate) =>
      SYSTEM_ROLE_SCOPE[candidate] === dto.scopeType && hasSystemRole(dto.roles, candidate),
  );
  if (role) return { status: 'resolved', role, scopeType: dto.scopeType, scopeId: dto.scopeId };
  if (
    dto.scopeType === 'TENANT' &&
    dto.scopeId &&
    dto.roles.length === 1 &&
    dto.roles[0]?.type === 'CUSTOM' &&
    dto.permissions.length > 0
  ) {
    return {
      status: 'resolved',
      role: 'CUSTOM',
      scopeType: 'TENANT',
      scopeId: dto.scopeId,
      permissions: [...dto.permissions],
      ...(dto.roles[0]?.name ? { roleName: dto.roles[0].name } : {}),
    };
  }
  return UNRESOLVED_ACCESS;
}

/** Identity selects onboarding only. It cannot supply a scope, permissions, or operational access. */
export function accessContextWithOnboarding(
  context: AccessContext,
  profile: Pick<AccountProfileDto, 'onboardingRole'>,
): AccessContext {
  if (context.status !== 'unresolved') return context;
  if (profile.onboardingRole === 'ASSOCIATION_ADMIN' || profile.onboardingRole === 'BUSINESS_OWNER')
    return { status: 'onboarding', role: profile.onboardingRole };
  return context;
}

/** A TENANT/COMPANY scope reference owned by another service; only a hint for IAM to evaluate. */
export interface ScopeCandidate {
  scopeType: 'TENANT' | 'COMPANY';
  scopeId: string;
}

/**
 * Supplies scope references the account is linked to by a domain service (for example the tenant
 * created from its own approved association registration). Never grants anything by itself.
 */
export type ScopeCandidateSource = () => Promise<readonly ScopeCandidate[]>;

/**
 * The Company comes from IAM, not from the client: `GET /api/accounts/me/company-access` answers
 * with the live effective permissions of the caller's own SYSTEM BUSINESS_OWNER @ COMPANY
 * assignment (IAM keeps at most one active assignment per account). It counts only when those
 * permissions really carry BUSINESS_OWNER for a concrete COMPANY scope.
 */
function accessContextFromCompanyAccess(dto: EffectivePermissionsDto | null): AccessContext {
  if (!dto || dto.scopeType !== 'COMPANY' || !dto.scopeId) return UNRESOLVED_ACCESS;
  const context = accessContextFromEffectivePermissions(dto);
  return context.status === 'resolved' && context.role === 'BUSINESS_OWNER'
    ? context
    : UNRESOLVED_ACCESS;
}

/**
 * Resolution order: PLATFORM, IAM self-only TENANT, IAM self-only COMPANY, then domain
 * candidates revalidated by IAM. Every login/session restore uses live authority.
 */
export function createIamAccessContextResolver(
  api: IamSessionApi,
  candidateSources: readonly ScopeCandidateSource[] = [],
): AccessContextResolver {
  return async () => {
    try {
      const platform = accessContextFromEffectivePermissions(
        await api.getMyEffectivePermissions('PLATFORM', null),
      );
      if (platform.status === 'resolved') return platform;
    } catch (error) {
      if (isAppError(error) && error.category === 'unauthorized') throw error;
      return UNRESOLVED_ACCESS;
    }
    try {
      const dto = await api.getMyTenantAccess();
      if (dto?.scopeType === 'TENANT' && dto.scopeId) {
        const tenant = accessContextFromEffectivePermissions(dto);
        if (
          tenant.status === 'resolved' &&
          (tenant.role === 'ASSOCIATION_ADMIN' || tenant.role === 'CUSTOM')
        )
          return tenant;
      }
    } catch (error) {
      if (isAppError(error) && error.category === 'unauthorized') throw error;
      // No assumed tenant when discovery is unavailable.
    }
    try {
      const company = accessContextFromCompanyAccess(await api.getMyCompanyAccess());
      if (company.status === 'resolved') return company;
    } catch (error) {
      if (isAppError(error) && error.category === 'unauthorized') throw error;
      // Discovery unavailable: never assume a Company; continue with the other sources.
    }
    for (const source of candidateSources) {
      let candidates: readonly ScopeCandidate[];
      try {
        candidates = await source();
      } catch {
        // A domain service being unavailable must not block sign-in; the account stays unresolved.
        continue;
      }
      for (const candidate of candidates) {
        try {
          const dto = await api.getMyEffectivePermissions(candidate.scopeType, candidate.scopeId);
          const context = accessContextFromEffectivePermissions(dto);
          if (
            context.status === 'resolved' &&
            dto.scopeType === candidate.scopeType &&
            dto.scopeId?.toLowerCase() === candidate.scopeId.toLowerCase()
          ) {
            return context;
          }
        } catch (error) {
          if (isAppError(error) && error.category === 'unauthorized') throw error;
        }
      }
    }
    return UNRESOLVED_ACCESS;
  };
}
