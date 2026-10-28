import { useLayoutEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { ApplicationShell, type AreaNavGroup as ShellNavGroup } from '../ApplicationShell';
import { Icon } from '@/shared/ui';
import { SuperAdminBrand } from './SuperAdminBrand';
import { SuperAdminNavigation } from './SuperAdminNavigation';

export interface AreaNavGroup extends ShellNavGroup {
  category?: string;
}

export interface SuperAdminShellProps {
  areaLabel: string;
  navigation: readonly AreaNavGroup[];
  notice?: ReactNode;
}

/** Shared workspace presentation; authentication, notifications and routes stay in ApplicationShell. */
export function SuperAdminShell({ areaLabel, navigation, notice }: SuperAdminShellProps) {
  const { pathname } = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  useLayoutEffect(() => {
    const content = document.getElementById('main-content');
    if (content) content.scrollTop = 0;
  }, [pathname]);

  return (
    <div className="sa-theme">
      <ApplicationShell
        areaLabel={areaLabel}
        tone="brand"
        brandMark={<SuperAdminBrand />}
        compactBrandMark={<SuperAdminBrand compact />}
        desktopSidebarCollapsed={sidebarCollapsed}
        renderSidebarNavigation={({ compact, onNavigate }) => (
          <SuperAdminNavigation
            navigation={navigation.map((group) => ({ ...group, section: group.category }))}
            compact={compact}
            onExpand={() => setSidebarCollapsed(false)}
            onNavigate={onNavigate}
          />
        )}
        sidebarControl={
          <button
            type="button"
            className="sa-sidebar-toggle"
            aria-label={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            title={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            aria-expanded={!sidebarCollapsed}
            aria-controls="application-desktop-sidebar"
            onClick={() => setSidebarCollapsed((value) => !value)}
          >
            <Icon name={sidebarCollapsed ? 'arrowRight' : 'arrowLeft'} className="h-4 w-4" />
          </button>
        }
        navigation={navigation.map((group) => ({ ...group, section: group.category }))}
        notice={notice}
        identity={
          <div className="sa-navigation-identity">
            <span className="sa-navigation-identity-icon">
              <Icon name="shield" className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-body font-semibold text-fg">Quản trị nền tảng</p>
              <p className="mt-0.5 text-caption text-fg-secondary">Không gian Super Admin</p>
            </div>
          </div>
        }
      />
    </div>
  );
}
