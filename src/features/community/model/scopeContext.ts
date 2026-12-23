import { createContext, useContext } from 'react';
import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';

/** Association side: the IAM-resolved tenant plus the live effective permissions IAM reported. */
export interface CommunityAuthority {
  tenantId: string;
  permissions: readonly string[];
  /** The association's own administrator; staff act by permission only. */
  isAdmin?: boolean;
  /** Live IAM effective permission check (Community, B2B and Insights codes alike). */
  allows: (permission: string) => boolean;
}

export const CommunityAuthorityContext = createContext<CommunityAuthority | null>(null);

/**
 * `allows` answers what the account can do now: while the association is suspended it can only read community
 * content. `holds` is the permission itself, for the few changes a suspended association may still make.
 */
export function useCommunityAuthority() {
  const value = useContext(CommunityAuthorityContext);
  const suspended = useMutationsBlocked();
  if (!value) throw new Error('useCommunityAuthority must be used inside CommunityAuthorityScope.');
  return {
    ...value,
    suspended,
    holds: value.allows,
    allows: (permission: string) =>
      value.allows(permission) &&
      !(suspended && permission.startsWith('COMMUNITY_') && !permission.endsWith('_READ')),
  };
}
