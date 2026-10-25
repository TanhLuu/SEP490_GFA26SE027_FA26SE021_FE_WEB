import { useEffect, useState, type ReactNode } from 'react';
import { AssociationThemeContext, type AssociationTheme } from './AssociationThemeContext';
const STORAGE_KEY = 'bizconnect_association_theme';

function getInitialTheme(): AssociationTheme {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function AssociationThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<AssociationTheme>(getInitialTheme);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Keep the selected theme for this session when storage is unavailable.
    }
  }, [theme]);

  return (
    <AssociationThemeContext.Provider
      value={{
        theme,
        toggleTheme: () => setTheme((current) => (current === 'dark' ? 'light' : 'dark')),
      }}
    >
      <div className="aa-theme association-workspace" data-theme={theme}>
        {children}
      </div>
    </AssociationThemeContext.Provider>
  );
}
