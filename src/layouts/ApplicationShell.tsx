import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { DisplayNamesProvider } from '@/features/directory';
import { accountPaths } from '@/features/account';
import { areaRootOf, NotificationBell, useUnreadNotifications } from '@/features/notification';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import {
  BrandMark,
  Icon,
  PageActionBarScope,
  PageActionBarOutlet,
  type IconName,
} from '@/shared/ui';
import { LIGHT, BRAND, ADMIN, ADMIN_FOCUS, FOCUS } from './applicationShellTheme';
import { SidebarNav, SidebarFooter, SidebarHeader } from './ApplicationSidebar';
import { ApplicationSidebarToggle } from './ApplicationSidebarToggle';
import { activeSelection } from './shellNavigation';

export interface AreaNavItem {
  to: string;
  label: string;
  /** Related detail/legacy paths that belong to the same workspace. Does not grant access. */
  activePaths?: readonly string[];
  /** Match the path exactly (area home, or a parent page whose children have their own items). */
  end?: boolean;
  /** Work waiting for the signed-in person behind this item (shown when above zero). */
  count?: number;
  /** Needs attention without a count (shown as a dot). */
  attention?: boolean;
}

/** A coherent section of an area (for example "Hội viên"). */
export interface AreaNavGroup {
  label: string;
  items: readonly AreaNavItem[];
  icon?: IconName;
  /** Small heading shown above the first group of each section (for example "Vận hành"). */
  section?: string;
}

/**
 * `admin` gives SA and AA the shared sidebar; `brand` and `light` retain the other presentations.
 */
type ShellTone = 'light' | 'brand' | 'admin';

export interface ApplicationShellProps {
  /** Visible name of the application area, also used as the landmark label. */
  areaLabel: string;
  /** Grouped section navigation of the area, composed by the area layout. */
  navigation?: readonly AreaNavGroup[];
  /** Area-wide message shown above every page of the area (for example an association portal mismatch). */
  notice?: ReactNode;
  tone?: ShellTone;
  /** Identity card under the brand mark (for example the association's name and status). */
  identity?: ReactNode;
  /** Association name/status shown in the shared account card instead of a separate sidebar card. */
  accountCaption?: ReactNode;
  /** Optional workspace logo in the administration account card. */
  accountAvatar?: ReactNode;
  /** Optional presentation slots; other areas retain the default BizConnect mark. */
  brandMark?: ReactNode;
  compactBrandMark?: ReactNode;
  /** Optional desktop presentation controls; supplied only by the SA shell. */
  desktopSidebarCollapsed?: boolean;
  onDesktopSidebarCollapsedChange?: (collapsed: boolean) => void;
  sidebarControl?: ReactNode;
  /** Shared tree navigation for administration; other workspaces may retain SidebarNav. */
  renderSidebarNavigation?: (options: {
    compact: boolean;
    onExpand: () => void;
    onNavigate?: () => void;
  }) => ReactNode;
  /** Shortcut in the top bar and sidebar footer, such as the association's public page. */
  publicLink?: { href: string; label: string };
  /** Optional destination for the sidebar's system home shortcut. */
  homeLinkHref?: string;
  /** Extra top-bar actions supplied by an area layout (the association theme toggle). */
  headerActions?: ReactNode;
  /** SA keeps a location-only top bar; AA retains notifications and its public-page shortcut. */
  showHeaderActions?: boolean;
}

/** Replays a short fade-in on the page area at each navigation without remounting the page. */
function usePageEntrance(pathname: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof node.animate !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    node.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 260, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
    );
  }, [pathname]);
  return ref;
}

/**
 * Responsive sidebar layout, with shared administration chrome and area-owned navigation.
 */
export function ApplicationShell({
  areaLabel,
  navigation = [],
  notice,
  tone: toneName = 'light',
  identity,
  accountCaption,
  accountAvatar,
  publicLink,
  brandMark,
  compactBrandMark,
  desktopSidebarCollapsed = false,
  onDesktopSidebarCollapsedChange,
  sidebarControl,
  renderSidebarNavigation,
  headerActions,
  showHeaderActions = true,
  homeLinkHref,
}: ApplicationShellProps) {
  const { pathname, search } = useLocation();
  const active = activeSelection(navigation, pathname, search);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [localSidebarCollapsed, setLocalSidebarCollapsed] = useState(false);
  const isSidebarCollapsed = desktopSidebarCollapsed || localSidebarCollapsed;
  const mobileSidebar = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const unread = useUnreadNotifications();
  const inboxPath = `${areaRootOf(pathname)}/inbox`;
  const admin = toneName === 'admin';
  const brand = toneName !== 'light';
  const tone = admin ? ADMIN : brand ? BRAND : LIGHT;
  const page = usePageEntrance(pathname);
  const setSidebarCollapsed = (next: boolean) => {
    if (onDesktopSidebarCollapsedChange) onDesktopSidebarCollapsedChange(next);
    else setLocalSidebarCollapsed(next);
  };
  const toggleSidebar = () => setSidebarCollapsed(!isSidebarCollapsed);
  const desktopCollapseControl =
    sidebarControl ??
    (admin ? (
      <ApplicationSidebarToggle
        compact={isSidebarCollapsed}
        onToggle={toggleSidebar}
        compactBrandMark={compactBrandMark}
      />
    ) : (
      <button
        type="button"
        className={`application-sidebar-collapse inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${brand ? 'border-white/20 bg-white/10' : 'border-border bg-surface hover:bg-subtle'} ${tone.toggle} ${FOCUS}`}
        aria-label={isSidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
        title={isSidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
        aria-expanded={!isSidebarCollapsed}
        aria-controls="application-desktop-sidebar"
        onClick={toggleSidebar}
      >
        <Icon name={isSidebarCollapsed ? 'sidebarExpand' : 'sidebarCollapse'} className="h-4 w-4" />
      </button>
    ));

  // Administration drawers contain keyboard focus and return it to the trigger on close.
  const customNavigation = Boolean(renderSidebarNavigation);
  useEffect(() => {
    if (!customNavigation || !mobileOpen) return;
    const drawer = mobileSidebar.current;
    const trigger = menuTrigger.current;
    if (!drawer) return;
    const focusable = () =>
      Array.from(
        drawer.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]',
        ),
      ).filter((element) => element.getClientRects().length > 0);
    focusable()[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
      } else if (event.key === 'Tab') {
        const elements = focusable();
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', closeOnDesktop);
    closeOnDesktop();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', closeOnDesktop);
      trigger?.focus();
    };
  }, [customNavigation, mobileOpen]);

  const publicAnchor = publicLink ? (
    <a
      href={publicLink.href}
      target="_blank"
      rel="noreferrer"
      className={`hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-caption font-semibold text-fg transition-colors hover:border-border-strong hover:bg-subtle sm:inline-flex ${FOCUS}`}
    >
      {publicLink.label}
      <Icon name="arrowRight" className="h-3.5 w-3.5 -rotate-45 text-fg-muted" />
    </a>
  ) : null;

  return (
    <PageActionBarScope enabled={admin}>
      <div
        className={`fixed inset-0 flex h-full w-full overflow-hidden bg-page ${brand ? 'aa-theme' : ''}`}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-primary focus:shadow-overlay"
        >
          Bỏ qua đến nội dung chính
        </a>

        {/* Desktop Sidebar (fixed/sticky) */}
        <aside
          id="application-desktop-sidebar"
          data-collapsed={isSidebarCollapsed ? 'true' : undefined}
          aria-label={`Thanh bên ${areaLabel}`}
          className={`${admin ? 'admin-sidebar group/admin-sidebar' : 'application-sidebar'} hidden overflow-hidden transition-[width] duration-200 motion-reduce:transition-none lg:flex lg:h-full lg:shrink-0 lg:flex-col ${isSidebarCollapsed ? 'lg:w-20' : admin ? 'lg:w-(--bc-sidebar-width)' : brand ? 'lg:w-[17rem]' : 'lg:w-64'} ${tone.aside}`}
        >
          <SidebarHeader
            areaLabel={areaLabel}
            tone={tone}
            identity={identity}
            brand={brand}
            brandMark={brandMark}
            compactBrandMark={compactBrandMark}
            compact={isSidebarCollapsed}
            sidebarControl={desktopCollapseControl}
          />
          {renderSidebarNavigation ? (
            renderSidebarNavigation({
              compact: isSidebarCollapsed,
              onExpand: () => setSidebarCollapsed(false),
            })
          ) : (
            <SidebarNav
              navigation={navigation}
              areaLabel={areaLabel}
              tone={tone}
              compact={isSidebarCollapsed}
            />
          )}
          <SidebarFooter
            areaLabel={areaLabel}
            accountCaption={accountCaption}
            accountAvatar={accountAvatar}
            tone={tone}
            compact={isSidebarCollapsed}
            homeLinkHref={homeLinkHref}
          />
        </aside>

        {/* Mobile Backdrop & Drawer (only mounted when mobileOpen is true to avoid duplicate DOM landmarks) */}
        {mobileOpen ? (
          <>
            <div
              className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside
              ref={mobileSidebar}
              id="application-mobile-sidebar"
              role={customNavigation ? 'dialog' : undefined}
              aria-modal={customNavigation ? true : undefined}
              aria-label={`Menu ${areaLabel}`}
              className={`${admin ? 'admin-sidebar group/admin-sidebar w-(--bc-sidebar-width) max-w-[85vw]' : 'application-sidebar w-72'} fixed inset-y-0 left-0 z-50 flex flex-col shadow-overlay lg:hidden ${tone.aside}`}
            >
              <div className="flex justify-end px-3 pt-3">
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Đóng menu"
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-md ${tone.toggle} ${admin ? `min-h-11 ${ADMIN_FOCUS}` : FOCUS}`}
                >
                  <Icon name="close" className={admin ? 'h-5 w-5 stroke-[1.5]' : 'h-5 w-5'} />
                </button>
              </div>
              <SidebarHeader
                areaLabel={areaLabel}
                tone={tone}
                identity={identity}
                brand={brand}
                brandMark={brandMark}
                compactBrandMark={compactBrandMark}
                compact={false}
              />
              {renderSidebarNavigation ? (
                renderSidebarNavigation({
                  compact: false,
                  onExpand: () => setSidebarCollapsed(false),
                  onNavigate: () => setMobileOpen(false),
                })
              ) : (
                <SidebarNav
                  navigation={navigation}
                  areaLabel={areaLabel}
                  tone={tone}
                  onNavigate={() => setMobileOpen(false)}
                />
              )}
              <SidebarFooter
                areaLabel={areaLabel}
                accountCaption={accountCaption}
                accountAvatar={accountAvatar}
                tone={tone}
                homeLinkHref={homeLinkHref}
                onNavigate={() => setMobileOpen(false)}
              />
            </aside>
          </>
        ) : null}

        {/* Main Content Area */}
        <div
          className="flex min-w-0 flex-1 flex-col h-full min-h-0 overflow-hidden"
          inert={customNavigation && mobileOpen ? true : undefined}
        >
          {/* Mobile Top Header */}
          <header className="sa-mobile-header relative z-30 flex h-16 shrink-0 w-full items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
            <div className="flex items-center gap-3">
              <button
                ref={menuTrigger}
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Mở menu"
                aria-expanded={customNavigation ? mobileOpen : undefined}
                aria-controls={customNavigation ? 'application-mobile-sidebar' : undefined}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-md text-fg-secondary hover:bg-subtle hover:text-fg ${FOCUS}`}
              >
                <Icon name="menu" className="h-5 w-5" />
              </button>
              <Link to={APP_ENTRY_PATH} aria-label={`BizConnect — ${areaLabel}`}>
                {compactBrandMark ?? <BrandMark compact />}
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span>{areaLabel}</span>
              </span>
            </div>
            {headerActions}
            {showHeaderActions ? <NotificationBell to={inboxPath} count={unread} /> : null}
          </header>

          {/* Desktop Top Header (Breadcrumb / Status bar) - FIXED at top, never moves */}
          <header
            className={`application-topbar relative z-30 hidden shrink-0 items-center gap-4 border-b border-border bg-surface/90 backdrop-blur lg:flex ${brand ? 'h-[4.25rem] px-8' : 'h-14 px-6'}`}
          >
            <div className="flex min-w-0 items-center gap-2 text-body">
              <span className={brand ? 'text-fg-secondary' : 'font-semibold text-fg'}>
                {areaLabel}
              </span>
              {/* A group named like the area (association "Hiệp hội") is not repeated. */}
              {active?.group ? (
                active.group.label === areaLabel ? null : (
                  <>
                    <Icon name="chevron" className="h-3.5 w-3.5 -rotate-90 text-fg-muted" />
                    <span className="text-fg-secondary">{active.group.label}</span>
                  </>
                )
              ) : pathname.startsWith(accountPaths.home) ? (
                <>
                  <Icon name="chevron" className="h-3.5 w-3.5 -rotate-90 text-fg-muted" />
                  <span className="font-semibold text-primary">Cài đặt tài khoản</span>
                </>
              ) : null}
              {active?.item &&
              active.group.items.length > 1 &&
              active.item.label !== active.group.label ? (
                <>
                  <Icon name="chevron" className="h-3.5 w-3.5 -rotate-90 text-fg-muted" />
                  <span className={`font-semibold ${brand ? 'text-fg' : 'text-primary'}`}>
                    {active.item.label}
                  </span>
                </>
              ) : null}
            </div>
            {showHeaderActions ? (
              <div className="application-topbar-actions ml-auto flex items-center gap-2">
                {publicAnchor}
                {headerActions}
                <NotificationBell to={inboxPath} count={unread} />
              </div>
            ) : null}
          </header>

          <PageActionBarOutlet />

          {/* Main Content View - Scrollbar is strictly contained here */}
          <main
            id="main-content"
            tabIndex={-1}
            aria-label={areaLabel}
            className={`flex flex-1 min-h-0 items-start justify-center overflow-y-auto focus:outline-none ${brand ? 'px-8 py-8' : 'px-4 py-8 md:px-6 lg:px-8'}`}
          >
            <div ref={page} className="w-full max-w-7xl">
              <DisplayNamesProvider>
                {notice ? <div className="mb-4 empty:hidden">{notice}</div> : null}
                <Outlet />
              </DisplayNamesProvider>
            </div>
          </main>
        </div>
      </div>
    </PageActionBarScope>
  );
}
