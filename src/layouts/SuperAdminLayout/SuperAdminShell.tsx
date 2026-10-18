import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { DisplayNamesProvider } from '@/features/directory/components/DisplayNames';
import { useAuth, useAuthSession } from '@/core/auth';
import { accountPaths } from '@/features/account';
import { useTenantHomeHref } from '@/features/tenant';
import { NotificationBell, useUnreadNotifications } from '@/features/notification';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { Icon, type IconName } from '@/shared/ui';

export interface AreaNavItem {
  to: string;
  label: string;
  end?: boolean;
}

export interface AreaNavGroup {
  label: string;
  items: readonly AreaNavItem[];
  icon?: IconName;
  category?: string;
}

export interface SuperAdminShellProps {
  areaLabel: string;
  navigation: readonly AreaNavGroup[];
  notice?: ReactNode;
}

function matchLength(item: AreaNavItem, pathname: string): number {
  if (pathname === item.to) return item.to.length;
  return !item.end && pathname.startsWith(`${item.to}/`) ? item.to.length : -1;
}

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

export function SuperAdminShell({ areaLabel, navigation = [], notice }: SuperAdminShellProps) {
  const { pathname } = useLocation();
  const content = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (content.current) content.current.scrollTop = 0;
  }, [pathname]);
  const active = activeSelection(navigation, pathname);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const session = useAuthSession();
  const { account } = useAuth();
  const homeHref = useTenantHomeHref();
  const unread = useUnreadNotifications();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    await session.logout();
  }

  const toggleGroup = (label: string, isGroupActive: boolean) => {
    setOpenGroups((prev) => {
      const current = prev[label] ?? isGroupActive;
      return { ...prev, [label]: !current };
    });
  };

  const renderNavList = (onNavigate?: () => void) => (
    <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {navigation.map((group) => {
        const isGroupActive = group.items.some((item) => matchLength(item, pathname) >= 0);
        const isOpen = openGroups[group.label] ?? isGroupActive;
        const first = group.items[0];
        if (!first) return null;

        // Single item link
        if (group.items.length === 1) {
          const activeItem = matchLength(first, pathname) >= 0;
          return (
            <div key={group.label}>
              <Link
                to={first.to}
                onClick={onNavigate}
                aria-current={activeItem ? 'page' : undefined}
                className={[
                  'group flex items-center gap-3 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium transition-all duration-150',
                  activeItem
                    ? 'bg-blue-50/80 text-blue-600 font-semibold shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                ].join(' ')}
              >
                {group.icon && (
                  <Icon
                    name={group.icon}
                    className={[
                      'h-4 w-4 shrink-0 transition-colors',
                      activeItem ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600',
                    ].join(' ')}
                  />
                )}
                <span className="truncate flex-1">{group.label}</span>
                {activeItem && <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />}
              </Link>
            </div>
          );
        }

        // Multiple sub-items
        return (
          <div key={group.label} className="space-y-0.5">
            <div
              className={[
                'flex items-center justify-between rounded-xl transition-all duration-150',
                isGroupActive
                  ? 'bg-slate-50 text-slate-900 font-medium'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              ].join(' ')}
            >
              <Link
                to={first.to}
                onClick={onNavigate}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium focus-visible:outline-none"
              >
                {group.icon && (
                  <Icon
                    name={group.icon}
                    className={[
                      'h-4 w-4 shrink-0 transition-colors',
                      isGroupActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600',
                    ].join(' ')}
                  />
                )}
                <span className="truncate">{group.label}</span>
              </Link>
              <button
                type="button"
                onClick={() => toggleGroup(group.label, isGroupActive)}
                aria-label={`Mở rộng ${group.label}`}
                className="mr-1 inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <span
                  className={`inline-flex transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                >
                  <Icon name="chevron" className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>

            {isOpen && (
              <div className="ml-5 space-y-0.5 border-l border-slate-100 pl-3 py-0.5">
                {group.items.map((item) => {
                  const activeItem = matchLength(item, pathname) >= 0;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={onNavigate}
                      aria-current={activeItem ? 'page' : undefined}
                      className={[
                        'block rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150',
                        activeItem
                          ? 'bg-blue-50/80 text-blue-600 font-semibold'
                          : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900',
                      ].join(' ')}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 flex h-full w-full overflow-hidden bg-[#F8FAFC] font-sans text-slate-800">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-blue-600 focus:px-3 focus:py-2 focus:text-white focus:shadow-overlay"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* Desktop Sidebar (Clean, Modern, Light Theme) */}
      <aside
        aria-label="Thanh điều hướng Quản trị nền tảng"
        className="hidden lg:flex lg:h-full lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-100 bg-white text-slate-700 overflow-hidden shadow-xs"
      >
        {/* Brand Header */}
        <div className="flex shrink-0 items-center border-b border-slate-100 px-4 py-4 bg-white">
          <Link
            to={APP_ENTRY_PATH}
            className="flex items-center gap-3 rounded-xl p-1 -m-1 transition-colors hover:bg-slate-50 focus-visible:outline-none"
            aria-label="BizConnect — Quản trị nền tảng"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-serif font-bold text-sm shadow-xs">
              BC
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-slate-900">BizConnect</span>
                <span className="inline-flex items-center rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-blue-600 border border-blue-100">
                  Super Admin
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate font-medium mt-0.5">
                Quản trị nền tảng
              </p>
            </div>
          </Link>
        </div>

        {/* Navigation items list without visible scrollbar */}
        {renderNavList()}

        {/* Sidebar Footer User Profile */}
        <div className="shrink-0 border-t border-slate-100 bg-slate-50/40 p-3 space-y-2">
          {(() => {
            const isAccountActive = pathname.startsWith(accountPaths.home);
            return (
              <Link
                to={accountPaths.home}
                className={[
                  'group flex items-center gap-3 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium transition-all duration-150 border',
                  isAccountActive
                    ? 'border-blue-100 bg-blue-50/80 text-blue-600 font-semibold shadow-xs'
                    : 'border-slate-100 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 hover:border-slate-200/60 shadow-xs',
                ].join(' ')}
              >
                <Icon
                  name="user"
                  className={[
                    'h-4 w-4 shrink-0 transition-colors',
                    isAccountActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600',
                  ].join(' ')}
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={[
                      'truncate text-xs font-semibold leading-tight transition-colors',
                      isAccountActive
                        ? 'text-blue-600'
                        : 'text-slate-800 group-hover:text-slate-900',
                    ].join(' ')}
                  >
                    {account?.displayName || 'Super Administrator'}
                  </p>
                  <p className="truncate text-[11px] text-slate-400 leading-tight mt-0.5">
                    {account?.email || 'admin@bizconnect.vn'}
                  </p>
                </div>
                {isAccountActive && (
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                )}
              </Link>
            );
          })()}

          <div className="flex items-center gap-2">
            <Link
              to={homeHref}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-xs"
            >
              <Icon name="home" className="h-3.5 w-3.5 text-slate-400" />
              <span>Trang chủ</span>
            </Link>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors shadow-xs cursor-pointer"
              title="Đăng xuất khỏi hệ thống"
            >
              <Icon
                name="logout"
                className="h-3.5 w-3.5 text-slate-400 group-hover:text-rose-600"
              />
              <span>Thoát</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Menu Quản trị nền tảng"
            className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-white text-slate-700 shadow-2xl lg:hidden"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3.5 bg-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-serif font-bold text-xs shadow-xs">
                  BC
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900">BizConnect</span>
                    <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 border border-blue-100">
                      Super Admin
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">Quản trị nền tảng</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Đóng menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>
            {renderNavList(() => setMobileOpen(false))}
          </aside>
        </>
      )}

      {/* Main View Container */}
      <div className="flex min-w-0 flex-1 flex-col h-full min-h-0 overflow-hidden bg-[#F8FAFC]">
        {/* Mobile Header */}
        <header className="flex h-14 shrink-0 w-full items-center justify-between border-b border-slate-100 bg-white px-4 lg:hidden shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <Icon name="menu" className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white font-serif font-bold text-xs shadow-xs">
                BC
              </div>
              <span className="text-sm font-bold text-slate-900">BizConnect</span>
              <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 border border-blue-100">
                Super Admin
              </span>
            </div>
          </div>
          <NotificationBell count={unread} />
        </header>

        {/* Desktop Header: Glassmorphism Top Navigation */}
        <header className="hidden h-14 shrink-0 items-center justify-between border-b border-slate-100 bg-white/95 px-8 backdrop-blur-md lg:flex shadow-xs z-20">
          {/* Breadcrumb Path */}
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 font-medium text-slate-500 hover:text-blue-600 transition-colors"
            >
              <Icon name="home" className="h-3.5 w-3.5" />
              <span>Quản trị nền tảng</span>
            </Link>

            {active?.group && (
              <>
                <span className="text-slate-300">/</span>
                <span className="font-medium text-slate-600">{active.group.label}</span>
              </>
            )}

            {active?.item && active.item.label !== active.group.label && (
              <>
                <span className="text-slate-300">/</span>
                <span className="font-semibold text-blue-600">{active.item.label}</span>
              </>
            )}
          </div>

          {/* Right Action / Status Badges */}
          <div className="flex items-center gap-4">
            <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-slate-200/70 bg-slate-50/80 px-3 py-1 text-xs font-medium text-slate-600 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Hệ thống: Hoạt động ổn định</span>
            </div>

            <div className="h-4 w-px bg-slate-200" />

            <NotificationBell count={unread} />
          </div>
        </header>

        {/* Main Content View with Smooth Scroll */}
        <main
          ref={content}
          id="main-content"
          tabIndex={-1}
          aria-label={areaLabel}
          className="flex flex-1 min-h-0 items-start justify-center overflow-y-auto px-4 py-8 focus:outline-none md:px-8 lg:px-10"
        >
          <div className="w-full max-w-7xl">
            <DisplayNamesProvider>
              {notice && <div className="mb-6">{notice}</div>}
              <Outlet />
            </DisplayNamesProvider>
          </div>
        </main>
      </div>
    </div>
  );
}
