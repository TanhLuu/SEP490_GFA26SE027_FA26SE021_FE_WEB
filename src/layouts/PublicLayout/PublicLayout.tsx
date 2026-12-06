import { Link, Outlet, useLocation } from 'react-router';
import { AuthExperience, authPaths } from '@/features/auth';
import { BizConnectLogo } from '@/shared/ui/BizConnectLogo';
import { buttonClassName, Icon } from '@/shared/ui';
import './PublicLayout.css';

/** Public account pages share one identity; business profiles retain the simpler content layout. */
export function PublicLayout() {
  const { pathname } = useLocation();
  const accountPage = Object.values(authPaths).some((path) => pathname === path);
  return (
    <div
      data-theme="light"
      className="public-layout flex h-dvh max-h-dvh flex-col overflow-hidden antialiased"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3"
      >
        Bỏ qua đến nội dung chính
      </a>
      {!accountPage ? (
        <header className="shrink-0 border-b border-border bg-surface">
          <div className="mx-auto flex min-h-18 w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link to="/" aria-label="BizConnect — Trang chủ">
              <BizConnectLogo />
            </Link>
            <Link to="/" className={buttonClassName('outline')}>
              <Icon name="arrowLeft" className="h-4 w-4" /> Về trang chủ
            </Link>
          </div>
        </header>
      ) : null}
      <main
        id="main-content"
        tabIndex={-1}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none ${accountPage ? '' : 'p-4 sm:p-6'}`}
      >
        {accountPage ? (
          <AuthExperience>
            <Outlet />
          </AuthExperience>
        ) : (
          <div className="mx-auto w-full max-w-6xl py-4">
            <Outlet />
          </div>
        )}
      </main>
      {!accountPage ? (
        <footer className="shrink-0 border-t border-border bg-surface">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-4 text-xs text-fg-muted sm:px-6">
            <span>BizConnect · Quản lý hiệp hội và kết nối doanh nghiệp.</span>
            <Link to="/register" className="text-primary">
              Hướng dẫn đăng ký
            </Link>
          </div>
        </footer>
      ) : null}
    </div>
  );
}
