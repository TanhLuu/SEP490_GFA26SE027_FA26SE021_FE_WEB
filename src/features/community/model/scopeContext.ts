import type { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { createContext, useContext } from 'react';
import type { AssociationDirectoryItem, MembershipStatus } from '../api/lookupApi';

/** Association side: the IAM-resolved tenant plus the live effective permissions IAM reported. */
export interface CommunityAuthority {
  tenantId: string;
  permissions: readonly string[];
  /** Live IAM effective permission check (Community, B2B and Insights codes alike). */
  allows: (permission: string) => boolean;
}

export const CommunityAuthorityContext = createContext<CommunityAuthority | null>(null);

export function useCommunityAuthority(): CommunityAuthority {
  const value = useContext(CommunityAuthorityContext);
  if (!value) throw new Error('useCommunityAuthority must be used inside CommunityAuthorityScope.');
  return value;
}

/** An association the authenticated Company holds a Membership in (Company & Membership data). */
export interface CommunityAssociation {
  tenantId: string;
  name: string;
  shortName: string | null;
  membershipStatus: MembershipStatus;
}

/**
 * Business side: which association's community the BUSINESS_OWNER is browsing. The choice is only
 * a selector among the Company's own memberships; Community re-derives Company and Membership from
 * IAM and Company & Membership on every request.
 */
export interface BusinessCommunity {
  companyId: string;
  associations: readonly CommunityAssociation[];
  current: CommunityAssociation;
  select: (tenantId: string) => void;
}

export const BusinessCommunityContext = createContext<BusinessCommunity | null>(null);

export function useBusinessCommunity(): BusinessCommunity {
  const value = useContext(BusinessCommunityContext);
  if (!value) throw new Error('useBusinessCommunity must be used inside BusinessCommunityScope.');
  return value;
}

export function associationName(item: Pick<AssociationDirectoryItem, 'displayName' | 'shortName'>) {
  return item.shortName ? `${item.displayName} (${item.shortName})` : item.displayName;
}

export interface AssociationWorkspace {
  companyId: string | null;
  associations: Pick<
    ReturnType<typeof useAsyncResource<CommunityAssociation[]>>,
    'status' | 'error' | 'reload'
  > & { data: CommunityAssociation[] | null };
  current: CommunityAssociation | null;
  select: (tenantId: string) => void;
}
export const AssociationWorkspaceContext = createContext<AssociationWorkspace | null>(null);
export function useBusinessAssociations() {
  return useContext(AssociationWorkspaceContext);
}
