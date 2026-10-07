import { useState } from 'react';
import { Link, Outlet } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { accountPaths } from '@/features/account';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { BrandMark, Button, Icon } from '@/shared/ui';

export interface ApplicationShellProps {
  /** Visible name of the application area, also used as the landmark label. */
  areaLabel: string;
}

/**
 * Chrome shared by the role application layouts (SuperAdmin / Association / Business): brand,
 * area badge, account link and sign-out. Area navigation is added with each area's features.
 */
export function ApplicationShell({ areaLabel }: ApplicationShellProps) {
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
            <Link className="text-primary underline" to={APP_ENTRY_PATH}>
              Chức năng
            </Link>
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
