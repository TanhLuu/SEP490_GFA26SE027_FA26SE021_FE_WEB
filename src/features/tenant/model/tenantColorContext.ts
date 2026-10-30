import { createContext, useContext } from 'react';

export const TenantColorContext = createContext<(() => void) | null>(null);
export function useRefreshTenantColors() {
  return useContext(TenantColorContext);
}
