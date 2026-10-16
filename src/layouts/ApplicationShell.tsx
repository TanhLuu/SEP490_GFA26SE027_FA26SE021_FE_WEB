import { useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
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
  /** Match the path exactly (area home, or a parent page whose children have their own items). */
  end?: boolean;
}

/** A coherent section of an area (for example "Hội viên"). */
export interface AreaNavGroup {
  label: string;
  items: readonly AreaNavItem[];
  icon?: IconName;
}

export interface ApplicationShellProps {
  /** Visible name of the application area, also used as the landmark label. */
  areaLabel: string;
  /** Grouped section navigation of the area, composed by the area layout. */
  navigation?: readonly AreaNavGroup[];
  /** Area-wide message shown above every page of the area (for example an association portal mismatch). */
  notice?: ReactNode;
}

function matchLength(item: AreaNavItem, pathname: string): number {
  if (pathname === item.to) return item.to.length;
  return !item.end && pathname.startsWith(`${item.to}/`) ? item.to.length : -1;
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
  onNavigate,
}: {
  navigation: readonly AreaNavGroup[];
  areaLabel: string;
  onNavigate?: () => void;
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
      className="flex-1 min-h-0 space-y-1 overflow-y-auto px-3 py-4"
    >
      {navigation.map((group) => {
        const isGroupActive = group.items.some((item) => matchLength(item, pathname) >= 0);
        const isOpen = openGroups[group.label] ?? isGroupActive;
        const first = group.items[0];
        if (!first) return null;

        // Group with single item: direct link
        if (group.items.length === 1) {
          const active = matchLength(first, pathname) >= 0;
          return (
            <div key={group.label}>
              <Link
                to={first.to}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={[
                  'flex items-center gap-3 rounded-md px-3 py-2 text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                  active
                    ? 'bg-primary-subtle font-semibold text-primary'
                    : 'font-medium text-fg-secondary hover:bg-subtle hover:text-fg',
                ].join(' ')}
              >
                {group.icon && (
                  <Icon
                    name={group.icon}
                    className={`h-4 w-4 shrink-0 ${active ? 'text-primary' : 'text-fg-muted'}`}
                  />
                )}
                <span className="truncate">{group.label}</span>
              </Link>
            </div>
          );
        }

        // Group with multiple sub-items: top link + toggle button + sub-links
        return (
          <div key={group.label} className="space-y-0.5">
            <div
              className={[
                'flex items-center justify-between rounded-md transition-colors',
                isGroupActive ? 'bg-subtle/70' : 'hover:bg-subtle',
              ].join(' ')}
            >
              <Link
                to={first.to}
                onClick={onNavigate}
                className={[
                  'flex min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2 text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                  isGroupActive
                    ? 'font-semibold text-fg'
                    : 'font-medium text-fg-secondary hover:text-fg',
                ].join(' ')}
              >
                {group.icon && (
                  <Icon
                    name={group.icon}
                    className={`h-4 w-4 shrink-0 ${isGroupActive ? 'text-primary' : 'text-fg-muted'}`}
                  />
                )}
                <span className="truncate">{group.label}</span>
              </Link>
              <button
                type="button"
                onClick={() => toggleGroup(group.label, isGroupActive)}
                aria-label={`Mở rộng ${group.label}`}
                className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span
                  className={`inline-flex transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                >
                  <Icon name="chevron" className="h-4 w-4" />
                </span>
              </button>
            </div>

            {isOpen ? (
              <ul className="ml-4 space-y-0.5 border-l border-border py-0.5 pl-4">
                {group.items.map((item) => {
                  const active = matchLength(item, pathname) >= 0;
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={onNavigate}
                        aria-current={active ? 'page' : undefined}
                        className={[
                          'block rounded-md px-2.5 py-1.5 text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                          active
                            ? 'bg-primary-subtle font-semibold text-primary'
                            : 'text-fg-secondary hover:bg-subtle hover:text-fg',
                        ].join(' ')}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

function SidebarFooter({ onNavigate, areaLabel }: { onNavigate?: () => void; areaLabel: string }) {
  const homeHref = useTenantHomeHref();
  const session = useAuthSession();
  const { account } = useAuth();
  const { pathname } = useLocation();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    await session.logout();
  }

  const isAccountActive = pathname.startsWith(accountPaths.home);

  return (
    <div className="shrink-0 border-t border-border p-3">
      <nav aria-label="Tài khoản" className="space-y-1">
        <Link
          to={homeHref}
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-md px-3 py-2 text-body font-medium text-fg-secondary transition-colors hover:bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="home" className="h-4 w-4 text-fg-muted" />
          <span>Về Trang chủ</span>
        </Link>
        <Link
          to={accountPaths.home}
          onClick={onNavigate}
          aria-current={isAccountActive ? 'page' : undefined}
          className={[
            'flex items-center gap-3 rounded-md p-2 text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
            isAccountActive
              ? 'bg-primary-subtle font-semibold text-primary'
              : 'text-fg hover:bg-subtle',
          ].join(' ')}
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-primary-subtle text-primary">
            <Icon name="user" className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-body font-medium leading-tight text-fg">
              {account?.displayName || 'Tài khoản'}
            </p>
            <p className="truncate text-caption font-medium text-primary leading-tight mt-0.5">
              {areaLabel}
            </p>
          </div>
        </Link>
        <Button
          variant="ghost"
          loading={signingOut}
          onClick={() => void signOut()}
          className="w-full justify-start text-fg-secondary hover:text-fg"
        >
          {signingOut ? null : <Icon name="logout" className="h-4 w-4" />}
          Đăng xuất
        </Button>
      </nav>
    </div>
  );
}

/**
 * ApplicationShell redesigned as a modern responsive sidebar layout for the role areas
 * (SuperAdmin / Association / Business).
 */
export function ApplicationShell({ areaLabel, navigation = [], notice }: ApplicationShellProps) {
  const { pathname } = useLocation();
  const active = activeSelection(navigation, pathname);
  const [mobileOpen, setMobileOpen] = useState(false);
  const unread = useUnreadNotifications();
  const inboxPath = `${areaRootOf(pathname)}/inbox`;

  return (
    <div className="fixed inset-0 flex h-full w-full overflow-hidden bg-page">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-primary focus:shadow-overlay"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* Desktop Sidebar (fixed/sticky) */}
      <aside
        aria-label={`Thanh bên ${areaLabel}`}
        className="hidden lg:flex lg:h-full lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface overflow-hidden"
      >
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-border px-5 py-4">
          <Link
            to={APP_ENTRY_PATH}
            className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            aria-label={`BizConnect — ${areaLabel}`}
          >
            <BrandMark />
          </Link>
          <div className="flex items-center">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
              <span className="truncate">{areaLabel}</span>
            </span>
          </div>
        </div>

        <SidebarNav navigation={navigation} areaLabel={areaLabel} />

        <SidebarFooter areaLabel={areaLabel} />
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
            aria-label={`Menu ${areaLabel}`}
            className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-surface shadow-overlay lg:hidden"
          >
            <div className="flex shrink-0 flex-col gap-2.5 border-b border-border px-4 py-4">
              <div className="flex items-center justify-between">
                <BrandMark />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Đóng menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md text-fg-secondary hover:bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <Icon name="close" className="h-5 w-5" />
                </button>
              </div>
              <div className="flex items-center">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                  <span className="truncate">{areaLabel}</span>
                </span>
              </div>
            </div>

            <SidebarNav
              navigation={navigation}
              areaLabel={areaLabel}
              onNavigate={() => setMobileOpen(false)}
            />

            <SidebarFooter areaLabel={areaLabel} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col h-full min-h-0 overflow-hidden">
        {/* Mobile Top Header */}
        <header className="flex h-16 shrink-0 w-full items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-fg-secondary hover:bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Icon name="menu" className="h-5 w-5" />
            </button>
            <Link to={APP_ENTRY_PATH} aria-label={`BizConnect — ${areaLabel}`}>
              <BrandMark compact />
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
              <span>{areaLabel}</span>
            </span>
          </div>
          <NotificationBell to={inboxPath} count={unread} />
        </header>

        {/* Desktop Top Header (Breadcrumb / Status bar) - FIXED at top, never moves */}
        <header className="hidden h-14 shrink-0 items-center border-b border-border bg-surface/95 px-6 backdrop-blur lg:flex">
          <div className="flex items-center gap-2 text-body">
            <span className="font-semibold text-fg">{areaLabel}</span>
            {active?.group ? (
              <>
                <span className="text-fg-muted" aria-hidden="true">
                  /
                </span>
                <span className="text-fg-secondary">{active.group.label}</span>
              </>
            ) : pathname.startsWith(accountPaths.home) ? (
              <>
                <span className="text-fg-muted" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-primary">Cài đặt tài khoản</span>
              </>
            ) : null}
            {active?.item && active.item.label !== active.group.label ? (
              <>
                <span className="text-fg-muted" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-primary">{active.item.label}</span>
              </>
            ) : null}
          </div>
          <div className="ml-auto">
            <NotificationBell to={inboxPath} count={unread} />
          </div>
        </header>

        {/* Main Content View - Scrollbar is strictly contained here */}
        <main
          id="main-content"
          tabIndex={-1}
          aria-label={areaLabel}
          className="flex flex-1 min-h-0 items-start justify-center overflow-y-auto px-4 py-8 focus:outline-none md:px-6 lg:px-8"
        >
          <div className="w-full max-w-7xl">
            <DisplayNamesProvider>
              {notice ? <div className="mb-4">{notice}</div> : null}
              <Outlet />
            </DisplayNamesProvider>
          </div>
        </main>
      </div>
    </div>
  );
}
