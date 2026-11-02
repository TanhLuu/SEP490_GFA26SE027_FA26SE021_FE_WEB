import type { ReactNode } from 'react';
import { usePortalTenant } from '@/core/tenantSite';
import { tenantColorStyle } from '../model/tenantColors';

/** Workspace CSS and portaled dialogs inherit branding only from the resolved portal host. */
export function AssociationWorkspace({ children }: { children: ReactNode }) {
  const portal = usePortalTenant();
  return (
    <div
      className="aa-theme association-workspace"
      data-theme="light"
      style={tenantColorStyle(portal)}
    >
      {children}
    </div>
  );
}
