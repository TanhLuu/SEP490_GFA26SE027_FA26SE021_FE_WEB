import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { DisplayNamesProvider } from '@/features/directory/components/DisplayNames';
import { useAuth, useAuthSession } from '@/core/auth';
import { accountPaths } from '@/features/account';
import { useTenantHomeHref } from '@/features/tenant';
import { areaRootOf, NotificationBell, useUnreadNotifications } from '@/features/notification';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { BrandMark, Button, Icon, type IconName } from '@/shared/ui';

export interface AreaNavItem {
  to: string;
  label: string;
  /** Related detail/legacy paths that belong to the same workspace. Does not grant access. */
  activePaths?: readonly string[];
  /** Match the path exactly (area home, or a parent page whose children have their own items). */
  end?: boolean;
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
 * `light` is the neutral workspace; `brand` paints the sidebar in the area's primary color (the
 * association's chosen color under TenantColorScope) for the desktop Association Admin workspace.
 */
export type ShellTone = 'light' | 'brand';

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
  /** Optional presentation slots; other areas retain the default BizConnect mark. */
  brandMark?: ReactNode;
  compactBrandMark?: ReactNode;
  /** Optional desktop presentation controls; supplied only by the SA shell. */
  desktopSidebarCollapsed?: boolean;
  onDesktopSidebarCollapsedChange?: (collapsed: boolean) => void;
  sidebarControl?: ReactNode;
  /** Optional SA navigation presentation. Other workspaces retain SidebarNav. */
  renderSidebarNavigation?: (options: { compact: boolean; onNavigate?: () => void }) => ReactNode;
  /** Shortcut in the top bar and sidebar footer, such as the association's public page. */
  publicLink?: { href: string; label: string };
  /** Optional destination for the sidebar's system home shortcut. */
  homeLinkHref?: string;
  /** Extra top-bar actions supplied by an area layout (the association theme toggle). */
  headerActions?: ReactNode;
}

interface ToneClasses {
  aside: string;
  divider: string;
  section: string;
  item: string;
  itemActive: string;
  icon: string;
  iconActive: string;
  groupActive: string;
  toggle: string;
  subRail: string;
  subItem: string;
  subItemActive: string;
  footerLink: string;
  avatar: string;
  name: string;
  caption: string;
  signOut: string;
}

const LIGHT: ToneClasses = {
  aside: 'border-r border-border bg-surface',
  divider: 'border-border',
  section: 'text-fg-muted',
  item: 'font-medium text-fg-secondary hover:bg-subtle hover:text-fg',
  itemActive: 'bg-primary-subtle font-semibold text-primary',
  icon: 'text-fg-muted',
  iconActive: 'text-primary',
  groupActive: 'font-semibold text-fg',
  toggle: 'text-fg-muted hover:text-fg',
  subRail: 'border-border',
  subItem: 'text-fg-secondary hover:bg-subtle hover:text-fg',
  subItemActive: 'bg-primary-subtle font-semibold text-primary',
  footerLink: 'text-fg-secondary hover:bg-subtle hover:text-fg',
  avatar: 'bg-primary-subtle text-primary',
  name: 'text-fg',
  caption: 'text-primary',
  signOut: 'text-fg-secondary hover:text-fg',
};

// White text on the association color: tenantColorStyle darkens that color to keep 4.5:1.
const BRAND: ToneClasses = {
  aside: 'bg-[color-mix(in_srgb,var(--bc-color-action-primary)_78%,#050b18)] text-white',
  divider: 'border-white/10',
  section: 'text-white/55',
  item: 'font-medium text-white/80 hover:bg-white/10 hover:text-white',
  itemActive: 'bg-white font-semibold text-primary shadow-sm',
  icon: 'text-white/60',
  iconActive: 'text-primary',
  groupActive: 'font-semibold text-white',
  toggle: 'text-white/60 hover:text-white',
  subRail: 'border-white/15',
  subItem: 'text-white/70 hover:bg-white/10 hover:text-white',
  subItemActive: 'bg-white font-semibold text-primary',
  footerLink: 'text-white/80 hover:bg-white/10 hover:text-white',
  avatar: 'bg-white/15 text-white',
  name: 'text-white',
  caption: 'text-white/65',
  signOut: 'text-white/75 hover:bg-white/10 hover:text-white',
};

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';

function matchLength(item: AreaNavItem, pathname: string): number {
  return [item.to, ...(item.activePaths ?? [])].reduce(
    (best, path) =>
      pathname === path || (!item.end && pathname.startsWith(`${path}/`))
        ? Math.max(best, path.length)
        : best,
    -1,
  );
}

/** The group and item that best match the current path (longest matching item wins). */
function activeSelection(groups: readonly AreaNavGroup[], pathname: string) {
  let best: { group: AreaNavGroup; item: AreaNavItem; length: number } | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      const length = matchLength(item, pathname);
      if (length >= 0 && (!best || length > best.length)) best = { group, item, length };
    }
  }
  return best;
}

function SidebarNav({
  navigation,
  areaLabel,
  tone,
  onNavigate,
  compact = false,
}: {
  navigation: readonly AreaNavGroup[];
  areaLabel: string;
  tone: ToneClasses;
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const { pathname } = useLocation();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (label: string, isGroupActive: boolean) => {
    setOpenGroups((prev) => {
      const current = prev[label] ?? isGroupActive;
      return { ...prev, [label]: !current };
    });
  };

  return (
    <nav
      aria-label={`Điều hướng ${areaLabel}`}
      className={`application-navigation flex-1 min-h-0 space-y-1 overflow-y-auto px-3 py-4 ${tone === BRAND ? 'no-scrollbar' : ''}`}
    >
      {navigation.map((group, index) => {
        const isGroupActive = group.items.some((item) => matchLength(item, pathname) >= 0);
        const isOpen = openGroups[group.label] ?? isGroupActive;
        const first = group.items[0];
        if (!first) return null;
        const heading =
          group.section && group.section !== navigation[index - 1]?.section ? (
            <p
              className={`${compact ? 'sr-only' : 'application-navigation-section px-3 pb-1.5 pt-4 text-[0.6875rem] font-semibold uppercase tracking-[0.14em]'} ${tone.section}`}
            >
              {group.section}
            </p>
          ) : null;

        // Group with single item: direct link
        if (group.items.length === 1) {
          const active = matchLength(first, pathname) >= 0;
          return (
            <div key={group.label} className="application-navigation-group">
              {heading}
              <Link
                to={first.to}
                title={compact ? group.label : undefined}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={[
                  `flex items-center ${compact ? 'justify-center px-2' : 'gap-3 px-3'} rounded-xl py-2.5 text-body transition-colors duration-200`,
                  FOCUS,
                  active ? tone.itemActive : tone.item,
                ].join(' ')}
              >
                {group.icon && (
                  <Icon
                    name={group.icon}
                    className={`h-[1.125rem] w-[1.125rem] shrink-0 ${active ? tone.iconActive : tone.icon}`}
                  />
                )}
                <span className={compact ? 'sr-only' : 'truncate'}>{group.label}</span>
              </Link>
            </div>
          );
        }

        // Group with multiple sub-items: top link + toggle button + sub-links
        return (
          <div key={group.label} className="application-navigation-group space-y-0.5">
            {heading}
            <div className="application-navigation-row flex items-center justify-between rounded-xl transition-colors">
              <Link
                to={first.to}
                title={compact ? group.label : undefined}
                onClick={onNavigate}
                className={[
                  `flex min-w-0 flex-1 items-center ${compact ? 'justify-center px-2' : 'gap-3 px-3'} rounded-xl py-2.5 text-body transition-colors duration-200`,
                  FOCUS,
                  isGroupActive ? tone.groupActive : tone.item,
                ].join(' ')}
              >
                {group.icon && (
                  <Icon
                    name={group.icon}
                    className={`h-[1.125rem] w-[1.125rem] shrink-0 ${isGroupActive && tone === LIGHT ? tone.iconActive : tone.icon}`}
                  />
                )}
                <span className={compact ? 'sr-only' : 'truncate'}>{group.label}</span>
              </Link>
              <button
                type="button"
                onClick={() => toggleGroup(group.label, isGroupActive)}
                aria-label={`Mở rộng ${group.label}`}
                aria-expanded={isOpen}
                className={`mr-1 inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${compact ? 'hidden' : ''} ${tone.toggle} ${FOCUS}`}
              >
                <span
                  className={`inline-flex transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                >
                  <Icon name="chevron" className="h-4 w-4" />
                </span>
              </button>
            </div>

            {/* Height animates open and closed; closed links leave the tab order. */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${compact ? 'hidden' : ''} ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
            >
              <div className="overflow-hidden" inert={!isOpen}>
                <ul className={`ml-[1.3rem] space-y-0.5 border-l py-1 pl-3 ${tone.subRail}`}>
                  {group.items.map((item) => {
                    const active = matchLength(item, pathname) >= 0;
                    return (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          title={compact ? item.label : undefined}
                          onClick={onNavigate}
                          aria-current={active ? 'page' : undefined}
                          className={[
                            'block rounded-lg px-3 py-1.5 text-body transition-colors duration-200',
                            FOCUS,
                            active ? tone.subItemActive : tone.subItem,
                          ].join(' ')}
                        >
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function SidebarFooter({
  onNavigate,
  areaLabel,
  tone,
  sidebarControl,
  compact = false,
  homeLinkHref,
}: {
  onNavigate?: () => void;
  areaLabel: string;
  tone: ToneClasses;
  sidebarControl?: ReactNode;
  compact?: boolean;
  homeLinkHref?: string;
}) {
  const tenantHomeHref = useTenantHomeHref();
  const homeHref = homeLinkHref ?? tenantHomeHref;
  const session = useAuthSession();
  const { account } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    await session.logout();
    navigate('/', { replace: true });
  }

  const isAccountActive = pathname.startsWith(accountPaths.home);
  const logoutButton = (
    <Button
      variant="ghost"
      loading={signingOut}
      onClick={() => void signOut()}
      aria-label="Đăng xuất"
      title={compact ? 'Đăng xuất' : undefined}
      className={`application-sidebar-logout w-full ${compact ? 'justify-center px-0' : 'justify-start'} ${tone.signOut}`}
    >
      {signingOut ? null : <Icon name="logout" className="h-4 w-4" />}
      <span className={compact ? 'sr-only' : ''}>Đăng xuất</span>
    </Button>
  );

  return (
    <div className={`application-sidebar-footer shrink-0 border-t p-3 ${tone.divider}`}>
      <nav aria-label="Tài khoản" className="space-y-1">
        <Link
          to={homeHref}
          title={compact ? 'Về Trang chủ' : undefined}
          onClick={onNavigate}
          className={`flex items-center ${compact ? 'justify-center px-0' : 'gap-3 px-3'} rounded-xl py-2 text-body font-medium transition-colors ${tone.footerLink} ${FOCUS}`}
        >
          <Icon name="home" className={`h-4 w-4 ${tone.icon}`} />
          <span className={compact ? 'sr-only' : ''}>Về Trang chủ</span>
        </Link>
        <Link
          to={accountPaths.home}
          title={compact ? account?.displayName || 'Tài khoản' : undefined}
          onClick={onNavigate}
          aria-current={isAccountActive ? 'page' : undefined}
          className={[
            'flex items-center gap-3 rounded-xl p-2 text-body font-medium transition-colors',
            compact ? 'justify-center px-0' : '',
            FOCUS,
            isAccountActive ? tone.itemActive : tone.footerLink,
          ].join(' ')}
        >
          <span
            className={`application-sidebar-avatar inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill ${tone.avatar}`}
          >
            <Icon name="user" className="h-4 w-4" />
          </span>
          <div className={compact ? 'sr-only' : 'min-w-0 flex-1'}>
            <p
              className={`truncate text-body font-semibold leading-tight ${isAccountActive ? '' : tone.name}`}
            >
              {account?.displayName || 'Tài khoản'}
            </p>
            <p
              className={`mt-0.5 truncate text-caption font-medium leading-tight ${isAccountActive ? '' : tone.caption}`}
            >
              {areaLabel}
            </p>
          </div>
        </Link>
        <div
          className={`application-sidebar-actions flex items-center gap-1 ${compact ? 'flex-col' : ''}`}
        >
          {logoutButton}
          {sidebarControl}
        </div>
      </nav>
    </div>
  );
}

function SidebarHeader({
  areaLabel,
  tone,
  identity,
  brand,
  brandMark,
  compactBrandMark,
  compact,
  sidebarControl,
}: {
  areaLabel: string;
  tone: ToneClasses;
  identity?: ReactNode;
  brand: boolean;
  brandMark?: ReactNode;
  compactBrandMark?: ReactNode;
  compact: boolean;
  sidebarControl?: ReactNode;
}) {
  const renderedBrandMark = compact
    ? (compactBrandMark ?? <BrandMark tone={brand ? 'inverse' : 'default'} compact />)
    : (brandMark ?? <BrandMark tone={brand ? 'inverse' : 'default'} />);
  return (
    <div
      className={`application-sidebar-header flex shrink-0 flex-col gap-3 border-b ${compact ? 'px-1' : 'px-4'} py-4 ${tone.divider}`}
    >
      <div
        className={`flex w-full items-center ${compact ? 'justify-center gap-1' : 'justify-between gap-2'}`}
      >
        <Link
          to={APP_ENTRY_PATH}
          className={`inline-flex ${compact ? 'self-center' : 'self-start'} rounded-md ${FOCUS}`}
          aria-label={`BizConnect — ${areaLabel}`}
        >
          {renderedBrandMark}
        </Link>
        {sidebarControl}
      </div>
      {!compact &&
        (identity !== undefined ? (
          identity
        ) : (
          <div className="flex items-center">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
              <span className="truncate">{areaLabel}</span>
            </span>
          </div>
        ))}
    </div>
  );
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
 * Responsive sidebar layout for the role areas. The Association Admin workspace uses the `brand`
 * tone (desktop-first; the association's colors), other areas the neutral `light` tone.
 */
function focusSuperAdminSearch() {
  const input = Array.from(
    document.querySelectorAll<HTMLInputElement>('.sa-nav-search-field input'),
  ).find((element) => element.getClientRects().length > 0);
  if (input) {
    input.focus();
    return;
  }
  const expand = document.querySelector<HTMLButtonElement>(
    '#application-desktop-sidebar .sa-nav-search-open',
  );
  if (expand?.getClientRects().length) {
    expand.click();
    return;
  }
  document
    .querySelector<HTMLButtonElement>('button[aria-controls="application-mobile-sidebar"]')
    ?.click();
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLInputElement>('#application-mobile-sidebar .sa-nav-search-field input')
      ?.focus(),
  );
}

export function ApplicationShell({
  areaLabel,
  navigation = [],
  notice,
  tone: toneName = 'light',
  identity,
  publicLink,
  brandMark,
  compactBrandMark,
  desktopSidebarCollapsed = false,
  onDesktopSidebarCollapsedChange,
  sidebarControl,
  renderSidebarNavigation,
  headerActions,
  homeLinkHref,
}: ApplicationShellProps) {
  const { pathname } = useLocation();
  const active = activeSelection(navigation, pathname);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [localSidebarCollapsed, setLocalSidebarCollapsed] = useState(false);
  const isSidebarCollapsed = desktopSidebarCollapsed || localSidebarCollapsed;
  const mobileSidebar = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const unread = useUnreadNotifications();
  const inboxPath = `${areaRootOf(pathname)}/inbox`;
  const brand = toneName === 'brand';
  const tone = brand ? BRAND : LIGHT;
  const page = usePageEntrance(pathname);
  const toggleSidebar = () => {
    const next = !isSidebarCollapsed;
    if (onDesktopSidebarCollapsedChange) onDesktopSidebarCollapsedChange(next);
    else setLocalSidebarCollapsed(next);
  };
  const desktopCollapseControl = sidebarControl ?? (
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
  );

  // SA's modal drawer contains keyboard focus and returns it to the trigger on close.
  // The default sidebar implementation in the other workspaces is unchanged.
  const customNavigation = Boolean(renderSidebarNavigation);
  useEffect(() => {
    if (!customNavigation) return;
    const onSearchShortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== 'k'
      )
        return;
      if (document.querySelector('[aria-modal="true"]:not(.application-sidebar)')) return;
      event.preventDefault();
      focusSuperAdminSearch();
    };
    document.addEventListener('keydown', onSearchShortcut);
    return () => document.removeEventListener('keydown', onSearchShortcut);
  }, [customNavigation]);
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
      className={`hidden h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-body font-semibold text-fg transition-colors hover:border-border-strong hover:bg-subtle sm:inline-flex ${FOCUS}`}
    >
      {publicLink.label}
      <Icon name="arrowRight" className="h-4 w-4 -rotate-45 text-fg-muted" />
    </a>
  ) : null;

  return (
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
        className={`application-sidebar hidden overflow-hidden transition-[width] duration-200 lg:flex lg:h-full lg:shrink-0 lg:flex-col ${isSidebarCollapsed ? 'lg:w-20' : brand ? 'lg:w-[17rem]' : 'lg:w-64'} ${tone.aside}`}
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
          renderSidebarNavigation({ compact: isSidebarCollapsed })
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
            className={`application-sidebar fixed inset-y-0 left-0 z-50 flex w-72 flex-col shadow-overlay lg:hidden ${tone.aside}`}
          >
            <div className="flex justify-end px-3 pt-3">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Đóng menu"
                className={`inline-flex h-9 w-9 items-center justify-center rounded-md ${tone.toggle} ${FOCUS}`}
              >
                <Icon name="close" className="h-5 w-5" />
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
              renderSidebarNavigation({ compact: false, onNavigate: () => setMobileOpen(false) })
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
            {!customNavigation ? (
              <Link to={APP_ENTRY_PATH} aria-label={`BizConnect — ${areaLabel}`}>
                {compactBrandMark ?? <BrandMark compact />}
              </Link>
            ) : null}
            {customNavigation ? (
              <span className="sa-mobile-breadcrumb">
                {areaLabel} / {active?.item.label ?? 'Tổng quan'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span>{areaLabel}</span>
              </span>
            )}
          </div>
          {headerActions}
          {!customNavigation ? <NotificationBell to={inboxPath} count={unread} /> : null}
        </header>

        {/* Desktop Top Header (Breadcrumb / Status bar) - FIXED at top, never moves */}
        <header
          className={`application-topbar relative z-30 hidden shrink-0 items-center gap-4 border-b border-border bg-surface/90 backdrop-blur lg:flex ${brand ? 'h-[4.25rem] px-8' : 'h-14 px-6'}`}
        >
          <div className="flex min-w-0 items-center gap-2 text-body">
            <span className={brand ? 'text-fg-secondary' : 'font-semibold text-fg'}>
              {areaLabel}
            </span>
            {active?.group ? (
              <>
                {customNavigation ? (
                  <span aria-hidden="true">/</span>
                ) : (
                  <Icon name="chevron" className="h-3.5 w-3.5 -rotate-90 text-fg-muted" />
                )}
                <span className="text-fg-secondary">
                  {customNavigation ? active.item.label : active.group.label}
                </span>
              </>
            ) : pathname.startsWith(accountPaths.home) ? (
              <>
                <Icon name="chevron" className="h-3.5 w-3.5 -rotate-90 text-fg-muted" />
                <span className="font-semibold text-primary">Cài đặt tài khoản</span>
              </>
            ) : null}
            {!customNavigation && active?.item && active.item.label !== active.group.label ? (
              <>
                <Icon name="chevron" className="h-3.5 w-3.5 -rotate-90 text-fg-muted" />
                <span className={`font-semibold ${brand ? 'text-fg' : 'text-primary'}`}>
                  {active.item.label}
                </span>
              </>
            ) : null}
          </div>
          {!customNavigation ? (
            <div className="ml-auto flex items-center gap-3">
              {publicAnchor}
              {headerActions}
              <NotificationBell to={inboxPath} count={unread} />
            </div>
          ) : null}
        </header>

        {/* Main Content View - Scrollbar is strictly contained here */}
        <main
          id="main-content"
          tabIndex={-1}
          aria-label={areaLabel}
          className={`flex flex-1 min-h-0 items-start justify-center overflow-y-auto focus:outline-none ${brand ? 'px-8 py-8' : 'px-4 py-8 md:px-6 lg:px-8'}`}
        >
          <div ref={page} className="w-full max-w-7xl">
            <DisplayNamesProvider>
              {notice ? <div className="mb-4">{notice}</div> : null}
              {customNavigation ? (
                <p className="sa-shell-eyebrow">{active?.group.section ?? 'Tổng quan'}</p>
              ) : null}
              <Outlet />
            </DisplayNamesProvider>
          </div>
        </main>
      </div>
    </div>
  );
}
