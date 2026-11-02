import { useLayoutEffect, type ReactNode } from 'react';
import { usePortalTenant } from '@/core/tenantSite';
import { tenantColorStyle } from '../model/tenantColors';

/** Branding follows the resolved host, never the tenant selected inside a workspace. */
export function PortalColorScope({ children }: { children: ReactNode }) {
  const portal = usePortalTenant();
  useLayoutEffect(() => {
    // The document also covers dialogs mounted in document.body before a workspace exists.
    const root = document.documentElement;
    const previous = Object.entries(tenantColorStyle(portal)).map(([name, value]) => {
      const saved = {
        name,
        value: root.style.getPropertyValue(name),
        priority: root.style.getPropertyPriority(name),
      };
      root.style.setProperty(name, String(value));
      return saved;
    });
    return () => {
      for (const { name, value, priority } of previous) {
        if (value) root.style.setProperty(name, value, priority);
        else root.style.removeProperty(name);
      }
    };
  }, [portal]);
  return children;
}
