import { isAppError } from '@/core/errors';
import { hasSystemRole, SYSTEM_ROLE_SCOPE, SYSTEM_ROLES } from '@/core/permissions';
import type { IamSessionApi } from './iamSessionApi';
import type { AccessContext, EffectivePermissionsDto } from './types';

export const UNRESOLVED_ACCESS: AccessContext = Object.freeze({ status: 'unresolved' });

/** Resolves the signed-in account's application context. The single seam for IAM discovery. */
export type AccessContextResolver = () => Promise<AccessContext>;

/**
 * Maps one IAM effective-permissions answer to an access context. A SYSTEM role only counts when it is
 * the role assignable at the evaluated scope type, so the scope recorded is the one IAM evaluated.
 */
export function accessContextFromEffectivePermissions(dto: EffectivePermissionsDto): AccessContext {
  const role = SYSTEM_ROLES.find(
    (candidate) =>
      SYSTEM_ROLE_SCOPE[candidate] === dto.scopeType && hasSystemRole(dto.roles, candidate),
  );
  return role
    ? { status: 'resolved', role, scopeType: dto.scopeType, scopeId: dto.scopeId }
    : UNRESOLVED_ACCESS;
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
export function accessContextFromCompanyAccess(dto: EffectivePermissionsDto | null): AccessContext {
  if (!dto || dto.scopeType !== 'COMPANY' || !dto.scopeId) return UNRESOLVED_ACCESS;
  const context = accessContextFromEffectivePermissions(dto);
  return context.status === 'resolved' && context.role === 'BUSINESS_OWNER'
    ? context
    : UNRESOLVED_ACCESS;
}

/**
 * Resolution order: PLATFORM (SUPER_ADMIN needs no scope ID), then IAM's self-only Company
 * discovery (BUSINESS_OWNER), then feature-provided TENANT candidates. TENANT IDs are still owned by
 * another service and IAM has no tenant discovery endpoint, so a candidate is accepted only when
 * IAM's live effective permissions report the matching SYSTEM role for exactly that scope.
 * Otherwise the account stays `unresolved` — nothing is inferred from email, URL, registration data
 * or user choice.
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
