import { createContext, useContext } from 'react';

export const TenantHomeContext = createContext('/');

export function useTenantHomeHref() {
  return useContext(TenantHomeContext);
}

/** Public name of the association whose colors are in scope (from the same colors response). */
export const TenantNameContext = createContext<string | null>(null);

export function useTenantDisplayName() {
  return useContext(TenantNameContext);
}

export const TenantLogoContext = createContext<string | null>(null);
export function useTenantLogoUrl() {
  return useContext(TenantLogoContext);
}
