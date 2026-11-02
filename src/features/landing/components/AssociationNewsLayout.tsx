import { useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useTenantSite } from '@/core/tenantSite';
import { useOptionalAuth } from '@/core/auth';
import { BrandImage } from '@/shared/ui/BrandImage';
import { BrandMark, PageLoader, StatusPanel, buttonClassName } from '@/shared/ui';
import { tenantColorStyle } from '@/features/tenant/model/tenantColors';
import { publicNewsPaths } from '../model/publicNews';
import '@/styles/association-portal.css';

/** Public routes resolve their tenant from the portal host, never from a tenant ID supplied in the URL. */
export function AssociationNewsLayout() {
  const portal = useTenantSite();
  const { status } = useOptionalAuth();
  const location = useLocation();
  const originalTitle = useRef(document.title);
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname, location.search]);
  useEffect(() => {
    const previousTitle = originalTitle.current;
    return () => {
      document.title = previousTitle;
    };
  }, []);
  if (portal.status === 'loading') return <PageLoader />;
  if (portal.status !== 'resolved')
    return (
      <div className="flex min-h-screen items-center justify-center bg-page px-4">
        <StatusPanel
          icon="document"
          title="Không tìm thấy trang tin hiệp hội"
          description="Vui lòng mở tin tức từ trang chủ của hiệp hội."
          actions={
            <Link to="/" className={buttonClassName('outline')}>
              Về trang chủ
            </Link>
          }
        />
      </div>
    );
  const site = portal.site;
  return (
    <div style={tenantColorStyle(site)} className="association-portal min-h-screen bg-page text-fg">
      <a
        href="#news-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3"
      >
        Bỏ qua đến nội dung
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <BrandImage
              src={site.logoUrl}
              alt={`Logo ${site.displayName}`}
              className="h-11 w-11 object-contain"
              fallback={<BrandMark compact />}
            />
            <span className="max-w-64 truncate font-serif text-lg font-semibold">
              {site.shortName || site.displayName}
            </span>
          </Link>
          <nav
            aria-label="Điều hướng trang tin"
            className="flex items-center gap-5 text-body font-medium"
          >
            <Link to="/" className="text-fg-secondary hover:text-primary">
              Trang chủ
            </Link>
            <Link
              to={publicNewsPaths.list}
              className="portal-news-active"
              aria-current={location.pathname === publicNewsPaths.list ? 'page' : undefined}
            >
              Tin tức
            </Link>
            <Link
              to={status === 'authenticated' ? '/app' : '/login'}
              className={`${buttonClassName('secondary')} portal-secondary-action`}
            >
              {status === 'authenticated' ? 'Vào ứng dụng' : 'Đăng nhập'}
            </Link>
          </nav>
        </div>
      </header>
      <main
        id="news-main"
        tabIndex={-1}
        className="mx-auto min-h-[65vh] w-full max-w-6xl px-5 py-8 focus:outline-none sm:px-6 sm:py-12"
      >
        <Outlet context={site} />
      </main>
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-caption text-fg-muted sm:px-6">
          <span>{site.displayName} · Tin tức công khai</span>
          <Link to="/" className="font-medium text-primary hover:underline">
            Về trang chủ hiệp hội
          </Link>
        </div>
      </footer>
    </div>
  );
}
