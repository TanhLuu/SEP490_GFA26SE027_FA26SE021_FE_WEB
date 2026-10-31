import type { ReactNode } from 'react';

/** Keeps association-wide presentation scoped while tenant colors come from the API color scope. */
export function AssociationWorkspace({ children }: { children: ReactNode }) {
  return (
    <div className="aa-theme association-workspace" data-theme="light">
      {children}
    </div>
  );
}
