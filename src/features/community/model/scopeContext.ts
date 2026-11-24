import { createContext, useContext } from 'react';
import type { AssociationDirectoryItem } from '../api/lookupApi';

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

export function associationName(item: Pick<AssociationDirectoryItem, 'displayName' | 'shortName'>) {
  return item.shortName ? `${item.displayName} (${item.shortName})` : item.displayName;
}
