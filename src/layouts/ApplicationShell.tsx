import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { accountPaths } from '@/features/account';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { BrandMark, Button, Icon } from '@/shared/ui';

export interface AreaNavItem {
  to: string;
  label: string;
  /** Match the path exactly (area home, or a parent page whose children have their own items). */
  end?: boolean;
}

/** A coherent section of an area (for example "Hội viên"); its items form the second row. */
export interface AreaNavGroup {
  label: string;
  items: readonly AreaNavItem[];
}

export interface ApplicationShellProps {
  /** Visible name of the application area, also used as the landmark label. */
  areaLabel: string;
  /** Grouped section navigation of the area, composed by the area layout. */
  navigation?: readonly AreaNavGroup[];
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

const TAB_CLASSES =
  '-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';

function AreaNavigation({ groups, label }: { groups: readonly AreaNavGroup[]; label: string }) {
  const { pathname } = useLocation();
  const active = activeSelection(groups, pathname);
  const subItems = active && active.group.items.length > 1 ? active.group.items : [];
  return (
    <nav aria-label={`Điều hướng ${label}`} className="border-t border-border">
      <ul className="mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto px-4 md:px-6 lg:px-8">
        {groups.map((group) => {
          const current = active?.group === group;
          const first = group.items[0];
          if (!first) return null;
          return (
            <li key={group.label} className="shrink-0">
              <Link
                to={first.to}
                aria-current={current && group.items.length === 1 ? 'page' : undefined}
                className={[
                  TAB_CLASSES,
                  current
                    ? 'border-primary text-primary'
                    : 'border-transparent text-fg-secondary hover:text-fg',
                ].join(' ')}
              >
                {group.label}
              </Link>
            </li>
          );
        })}
      </ul>
      {subItems.length > 0 ? (
        <ul
          aria-label={active?.group.label}
          className="mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto border-t border-border bg-subtle/60 px-4 py-1 md:px-6 lg:px-8"
        >
          {subItems.map((item) => {
            const current = active?.item === item;
            return (
              <li key={item.to} className="shrink-0">
                <Link
                  to={item.to}
                  aria-current={current ? 'page' : undefined}
                  className={[
                    'inline-flex min-h-9 items-center rounded-md px-3 text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                    current
                      ? 'bg-surface font-semibold text-primary shadow-card'
                      : 'text-fg-secondary hover:bg-surface hover:text-fg',
                  ].join(' ')}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </nav>
  );
}

/**
 * Chrome shared by the role application layouts (SuperAdmin / Association / Business): brand,
 * area badge, account link and sign-out. Area navigation is added with each area's features.
 */
export function ApplicationShell({ areaLabel, navigation }: ApplicationShellProps) {
  const session = useAuthSession();
  const { account } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    await session.logout();
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-primary"
      >
        Bỏ qua đến nội dung chính
      </a>
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 md:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to={APP_ENTRY_PATH}
              className="rounded-md"
              aria-label={`BizConnect — ${areaLabel}`}
            >
              <BrandMark />
            </Link>
            <span className="rounded-pill bg-primary-subtle px-2.5 py-0.5 text-caption font-semibold text-primary">
              {areaLabel}
            </span>
          </div>
          <nav aria-label="Tài khoản" className="flex items-center gap-4">
            <Link
              to={accountPaths.home}
              className="inline-flex min-h-11 max-w-[14rem] items-center gap-2 rounded-md px-2 text-body font-medium text-fg hover:bg-subtle"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-primary-subtle text-primary">
                <Icon name="user" className="h-4 w-4" />
              </span>
              <span className="truncate">{account?.displayName || 'Tài khoản'}</span>
            </Link>
            <Button variant="ghost" loading={signingOut} onClick={() => void signOut()}>
              {signingOut ? null : <Icon name="logout" className="h-4 w-4" />}
              Đăng xuất
            </Button>
          </nav>
        </div>
        {navigation && navigation.length > 0 ? (
          <AreaNavigation groups={navigation} label={areaLabel} />
        ) : null}
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        aria-label={areaLabel}
        className="flex flex-1 items-start justify-center px-4 py-8 focus:outline-none md:px-6 lg:px-8"
      >
        <Outlet />
      </main>
    </div>
  );
}
