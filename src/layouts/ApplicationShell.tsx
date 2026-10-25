import { useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { accountPaths } from '@/features/account';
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
  /**
   * Optional extra actions rendered in the top header bar, between the "Trang chủ" link and the
   * account link. Used by area-specific layouts (e.g. AssociationLayout injects the theme toggle).
   */
  headerActions?: ReactNode;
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
      className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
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

function SidebarFooter({ onNavigate }: { onNavigate?: () => void }) {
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
    <div className="border-t border-border p-3">
      <nav aria-label="Tài khoản" className="space-y-1">
        <Link
          to="/"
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
            <p className="text-caption text-fg-muted leading-tight">Cài đặt tài khoản</p>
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
export function ApplicationShell({ areaLabel, navigation = [], headerActions }: ApplicationShellProps) {
  const { pathname } = useLocation();
  const active = activeSelection(navigation, pathname);
  const { account } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-page">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-primary focus:shadow-overlay"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* Desktop Sidebar (fixed/sticky) */}
      <aside
        aria-label={`Thanh bên ${areaLabel}`}
        className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5">
          <Link
            to={APP_ENTRY_PATH}
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            aria-label={`BizConnect — ${areaLabel}`}
          >
            <BrandMark />
          </Link>
          <span className="rounded-pill bg-primary-subtle px-2.5 py-0.5 text-caption font-semibold text-primary">
            {areaLabel}
          </span>
        </div>

        <SidebarNav navigation={navigation} areaLabel={areaLabel} />

        <SidebarFooter />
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
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
              <div className="flex items-center gap-2">
                <BrandMark />
                <span className="rounded-pill bg-primary-subtle px-2 py-0.5 text-caption font-semibold text-primary">
                  {areaLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Đóng menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-fg-secondary hover:bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>

            <SidebarNav
              navigation={navigation}
              areaLabel={areaLabel}
              onNavigate={() => setMobileOpen(false)}
            />

            <SidebarFooter onNavigate={() => setMobileOpen(false)} />
          </aside>
        </>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Header */}
        <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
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
              <BrandMark />
            </Link>
            <span className="rounded-pill bg-primary-subtle px-2 py-0.5 text-caption font-semibold text-primary">
              {areaLabel}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-fg-secondary hover:bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              aria-label="Về trang chủ"
            >
              <Icon name="home" className="h-4 w-4" />
            </Link>
            {headerActions}
            <Link
              to={accountPaths.home}
              className="inline-flex h-9 w-9 items-center justify-center rounded-pill bg-primary-subtle text-primary"
              aria-label="Tài khoản"
            >
              <Icon name="user" className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Desktop Top Header (Breadcrumb / Status bar) */}
        <header className="hidden h-14 shrink-0 items-center justify-between border-b border-border bg-surface/95 px-6 backdrop-blur lg:flex">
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
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg-secondary transition-colors hover:bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Icon name="home" className="h-3.5 w-3.5 text-primary" />
              <span>Trang chủ</span>
            </Link>
            {headerActions}
            <Link
              to={accountPaths.home}
              className={[
                'inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                pathname.startsWith(accountPaths.home)
                  ? 'bg-primary-subtle font-semibold text-primary'
                  : 'text-fg hover:bg-subtle',
              ].join(' ')}
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-pill bg-primary-subtle text-primary">
                <Icon name="user" className="h-3.5 w-3.5" />
              </span>
              <span className="max-w-[12rem] truncate">{account?.displayName || 'Tài khoản'}</span>
            </Link>
          </div>
        </header>

        {/* Main Content View */}
        <main
          id="main-content"
          tabIndex={-1}
          aria-label={areaLabel}
          className="flex flex-1 items-start justify-center px-4 py-8 focus:outline-none md:px-6 lg:px-8"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
