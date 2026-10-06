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

/**
 * Today IAM can only be asked about scopes the client already knows. PLATFORM needs no scope ID, so
 * SUPER_ADMIN is discoverable; TENANT/COMPANY IDs are owned by other services and IAM has no
 * "my access contexts" endpoint (BACKEND CONTRACT GAP, docs/AUTH-FLOW.md §9.6). Every other account
 * stays `unresolved` — nothing is inferred from email, URL or user choice.
 */
export function createIamAccessContextResolver(api: IamSessionApi): AccessContextResolver {
  return async () => {
    try {
      return accessContextFromEffectivePermissions(
        await api.getMyEffectivePermissions('PLATFORM', null),
      );
    } catch (error) {
      if (isAppError(error) && error.category === 'unauthorized') throw error;
      return UNRESOLVED_ACCESS;
    }
  };
}
