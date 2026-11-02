import type { ReactNode } from 'react';

/** Main-host association workspace uses the platform's default theme. */
export function AssociationWorkspace({ children }: { children: ReactNode }) {
  return (
    <div className="aa-theme association-workspace" data-theme="light">
      {children}
    </div>
  );
}
