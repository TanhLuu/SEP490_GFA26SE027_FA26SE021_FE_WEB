import { createContext, useContext } from 'react';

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
