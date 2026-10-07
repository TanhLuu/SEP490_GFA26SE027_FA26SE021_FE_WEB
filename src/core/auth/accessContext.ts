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
 * Today IAM can only be asked about scopes the client already knows. PLATFORM needs no scope ID, so
 * SUPER_ADMIN is discoverable; TENANT/COMPANY IDs are owned by other services and IAM has no
 * "my access contexts" endpoint (BACKEND CONTRACT GAP, docs/AUTH-FLOW.md §9.6). Feature-provided
 * candidate sources may propose scope IDs; each is accepted only when IAM's live effective
 * permissions report the matching SYSTEM role for exactly that scope. Otherwise the account stays
 * `unresolved` — nothing is inferred from email, URL or user choice.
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
