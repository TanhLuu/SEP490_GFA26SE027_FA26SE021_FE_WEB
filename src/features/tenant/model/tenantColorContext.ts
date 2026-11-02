import { createContext, useContext } from 'react';
import type { TenantColors } from './tenantColors';

export const TenantColorContext = createContext<(() => void) | null>(null);
export const TenantSavedColorsContext = createContext<TenantColors | null>(null);

export function useSavedTenantColors() {
  return useContext(TenantSavedColorsContext);
}

export function useRefreshTenantColors() {
  return useContext(TenantColorContext);
}
