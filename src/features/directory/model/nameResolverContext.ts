import { createContext, useContext } from 'react';
import type { createNameResolver } from './displayNames';

/** The signed-in scope's name resolver, provided by DisplayNamesProvider. */
export const Names = createContext<ReturnType<typeof createNameResolver> | null>(null);

/** The resolver, for code that needs names outside rendering (exports). */
export function useNameResolver() {
  return useContext(Names);
}
