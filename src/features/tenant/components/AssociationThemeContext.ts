import { createContext, useContext } from 'react';

export type AssociationTheme = 'light' | 'dark';

export interface AssociationThemeContextValue {
  theme: AssociationTheme;
  toggleTheme: () => void;
}

export const AssociationThemeContext = createContext<AssociationThemeContextValue | null>(null);

export function useAssociationTheme() {
  const context = useContext(AssociationThemeContext);
  if (!context) throw new Error('useAssociationTheme must be used within AssociationThemeProvider');
  return context;
}
