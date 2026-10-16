import { createContext, useContext } from 'react';

export const TenantHomeContext = createContext('/');

export function useTenantHomeHref() {
  return useContext(TenantHomeContext);
}
