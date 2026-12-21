import { useLayoutEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { ApplicationShell, type AreaNavGroup as ShellNavGroup } from '../ApplicationShell';
import { PageTitleShownContext } from '@/shared/ui';
import { activeSelection } from '../shellNavigation';
import { SuperAdminBrand } from './SuperAdminBrand';
import { ApplicationTreeNavigation } from '../ApplicationTreeNavigation';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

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
  useBodyClass('sa-theme-active');
  useBodyClass('admin-console-active');
  const { pathname, search } = useLocation();
  const sections = navigation.map((group) => ({ ...group, section: group.category }));
  // A page reached straight from the menu is already named by the menu and the top bar.
  const selected = activeSelection(sections, pathname, search);
  const titleShown = selected?.item.to.split('?')[0] === pathname;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  useLayoutEffect(() => {
    const content = document.getElementById('main-content');
    if (content) content.scrollTop = 0;
  }, [pathname]);

  return (
    <PageTitleShownContext value={titleShown}>
      <div className="sa-theme admin-console" data-theme="light">
        <ApplicationShell
          areaLabel={areaLabel}
          tone="admin"
          showHeaderActions={false}
          brandMark={<SuperAdminBrand />}
          compactBrandMark={<SuperAdminBrand compact />}
          desktopSidebarCollapsed={sidebarCollapsed}
          onDesktopSidebarCollapsedChange={setSidebarCollapsed}
          renderSidebarNavigation={({ compact, onNavigate }) => (
            <ApplicationTreeNavigation
              areaLabel={areaLabel}
              navigation={sections}
              compact={compact}
              onExpand={() => setSidebarCollapsed(false)}
              onNavigate={onNavigate}
            />
          )}
          navigation={sections}
          notice={notice}
          identity={null}
        />
      </div>
    </PageTitleShownContext>
  );
}
