import { Link, Outlet } from 'react-router';
import { BrandMark } from '@/shared/ui';
import { useAuth } from '@/core/auth';

/** Shell for signed-out pages and accounts without a resolved product surface. */
export function PublicLayout() {
  const { status } = useAuth();
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-primary"
      >
        Bỏ qua đến nội dung chính
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 md:px-6 lg:px-8">
          <Link to="/" className="rounded-md" aria-label="BizConnect — Trang chủ">
            <BrandMark />
          </Link>
          {status === 'authenticated' ? (
            <nav
              aria-label="Doanh nghiệp và quyền truy cập"
              className="ml-auto flex flex-wrap gap-4 text-caption text-primary"
            >
              <Link to="/business-registration">Đăng ký doanh nghiệp</Link>
              <Link to="/company-access">Quyền doanh nghiệp</Link>
              <Link to="/membership-access">Quyền hiệp hội</Link>
            </nav>
          ) : null}
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 items-start justify-center px-4 py-8 focus:outline-none md:px-6 md:py-12 lg:items-center lg:px-8"
      >
        <Outlet />
      </main>
      <footer className="border-t border-border bg-surface">
        <p className="mx-auto w-full max-w-6xl px-4 py-4 text-caption text-fg-muted md:px-6 lg:px-8">
          © BizConnect — Nền tảng kết nối hiệp hội và doanh nghiệp.
        </p>
      </footer>
    </div>
  );
}
