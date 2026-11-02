import { createContext, useContext } from 'react';
import type { TenantColors } from './tenantColors';

export const TenantColorContext = createContext<(() => void) | null>(null);
export const TenantSavedColorsContext = createContext<TenantColors | null>(null);

/** Saved tenant branding for an isolated public-page preview, independent of host styling. */
export function useSavedTenantColors() {
  return useContext(TenantSavedColorsContext);
}

export function useRefreshTenantColors() {
  return useContext(TenantColorContext);
}
