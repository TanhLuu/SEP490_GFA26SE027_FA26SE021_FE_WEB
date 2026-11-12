import { useLayoutEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { ApplicationShell, type AreaNavGroup as ShellNavGroup } from '../ApplicationShell';
import { Icon, PageTitleShownContext } from '@/shared/ui';
import { activeSelection } from '../shellNavigation';
import { SuperAdminBrand } from './SuperAdminBrand';
import { SuperAdminNavigation } from './SuperAdminNavigation';
import { useBodyClass } from '@/shared/hooks/useBodyClass';
import { ADMIN_FOCUS } from '../applicationShellTheme';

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
      <div className="sa-theme" data-theme="light">
        <ApplicationShell
          areaLabel={areaLabel}
          tone="admin"
          brandMark={<SuperAdminBrand />}
          compactBrandMark={<SuperAdminBrand compact />}
          desktopSidebarCollapsed={sidebarCollapsed}
          onDesktopSidebarCollapsedChange={setSidebarCollapsed}
          renderSidebarNavigation={({ compact, onNavigate }) => (
            <SuperAdminNavigation
              navigation={sections}
              compact={compact}
              onExpand={() => setSidebarCollapsed(false)}
              onNavigate={onNavigate}
            />
          )}
          sidebarControl={
            sidebarCollapsed ? (
              // Collapsed: the BizConnect mark itself expands the rail; hover and focus reveal the icon.
              <button
                type="button"
                className={`group/expand relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border-0 bg-transparent text-white transition-colors hover:bg-black/20 motion-reduce:transition-none ${ADMIN_FOCUS}`}
                aria-label="Mở rộng thanh bên"
                title="Mở rộng thanh bên"
                aria-expanded={false}
                aria-controls="application-desktop-sidebar"
                onClick={() => setSidebarCollapsed(false)}
              >
                <span className="transition-opacity duration-150 group-hover/expand:opacity-0 group-focus-visible/expand:opacity-0 motion-reduce:transition-none">
                  <SuperAdminBrand compact />
                </span>
                <Icon
                  name="sidebarExpand"
                  className="absolute h-5 w-5 stroke-[1.6] opacity-0 transition-opacity duration-150 group-hover/expand:opacity-100 group-focus-visible/expand:opacity-100 motion-reduce:transition-none"
                />
              </button>
            ) : (
              <button
                type="button"
                className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[9px] border border-white/20 bg-transparent text-(--bc-color-sidebar-foreground) transition-colors hover:bg-black/15 hover:text-white motion-reduce:transition-none ${ADMIN_FOCUS}`}
                aria-label="Thu gọn thanh bên"
                title="Thu gọn thanh bên"
                aria-expanded
                aria-controls="application-desktop-sidebar"
                onClick={() => setSidebarCollapsed(true)}
              >
                <Icon name="sidebarCollapse" className="h-[18px] w-[18px] stroke-[1.6]" />
              </button>
            )
          }
          navigation={sections}
          notice={notice}
          identity={null}
        />
      </div>
    </PageTitleShownContext>
  );
}
