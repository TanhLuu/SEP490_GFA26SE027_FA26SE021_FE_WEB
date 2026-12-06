import { useEffect, useRef, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { tenantHomeHref, type TenantSite } from '@/core/tenantSite';
import { BrandImage } from '@/shared/ui/BrandImage';
import { initials } from '../model/portalIdentity';
import { publicNewsPaths } from '@/core/tenantSite';
import { usePortalSection } from '../model/usePortalSection';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';

/** The same identity and public navigation remain available on the home, news and article pages. */
export function AssociationPortalHeader({ site }: { site: TenantSite }) {
  const headerRef = useRef<HTMLElement>(null);
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const onNews =
    pathname === publicNewsPaths.list || pathname.startsWith(`${publicNewsPaths.list}/`);
  const items = [
    { to: '/#about', label: 'Giới thiệu', show: true },
    { to: '/#packages', label: 'Gói hội viên', show: !!site.landing?.showPackages },
    { to: '/#events', label: 'Sự kiện', show: !!site.landing?.showEvents },
    { to: '/#news', label: 'Tin tức', show: !!site.landing?.showNews },
    { to: '/#join', label: 'Quy trình gia nhập', show: true },
    { to: '/#contact', label: 'Liên hệ', show: true },
  ].filter((item) => item.show);
  const sectionKey = items.map((item) => item.to.slice(2)).join(',');
  const visibleSection = usePortalSection(
    headerRef,
    sectionKey,
    `${pathname}${hash}`,
    pathname === '/',
  );
  const activeTarget = onNews ? '/#news' : `/#${visibleSection || hash.slice(1) || 'about'}`;

  useEffect(() => {
    const active = headerRef.current?.querySelector<HTMLElement>('[aria-current]');
    const nav = active?.parentElement;
    if (!active || !nav) return;
    const bounds = active.getBoundingClientRect();
    const menu = nav.getBoundingClientRect();
    if (bounds.left < menu.left) nav.scrollLeft += bounds.left - menu.left;
    else if (bounds.right > menu.right) nav.scrollLeft += bounds.right - menu.right;
  }, [activeTarget]);

  // On the portal home a menu item always scrolls to its section, also when the address already
  // carries that section (a second click, or after scrolling away). Other pages navigate home.
  const scrollToSection = (event: MouseEvent<HTMLAnchorElement>, to: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    if (pathname !== '/') return;
    const section = document.getElementById(to.slice(2));
    if (!section) return;
    event.preventDefault();
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    if (hash !== to.slice(1))
      void navigate(to, {
        replace: true,
        preventScrollReset: true,
        state: { portalScrolled: true },
      });
  };

  return (
    <header
      ref={headerRef}
      className="portal-header sticky top-0 z-40 border-b border-border bg-surface"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 sm:gap-x-6 sm:px-6">
        <Link
          to="/"
          title={site.displayName}
          className={`flex min-w-0 max-w-lg items-center gap-3 rounded-xl ${FOCUS}`}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl">
            <BrandImage
              src={site.logoUrl}
              alt={`Logo ${site.displayName}`}
              className="h-full w-full object-contain"
              fallback={
                <span
                  aria-hidden="true"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-base text-fg-on-action"
                >
                  {initials(site.shortName || site.displayName) || 'HH'}
                </span>
              }
            />
          </span>
          <span className="min-w-0 flex-1 overflow-hidden">
            <span className="block truncate text-body font-bold text-fg">{site.displayName}</span>
            {site.shortName ? (
              <span className="block truncate text-caption text-fg-muted">{site.shortName}</span>
            ) : null}
          </span>
        </Link>
        <a
          href={tenantHomeHref(null)}
          aria-label="Về trang chính BizConnect"
          className={`inline-flex min-h-11 items-center justify-center justify-self-end rounded-xl bg-primary px-3 py-2 text-center text-body font-semibold text-fg-on-action transition-colors hover:bg-primary-hover sm:px-4 ${FOCUS}`}
        >
          <span className="sm:hidden">Về BizConnect</span>
          <span className="hidden sm:inline">Về trang chính BizConnect</span>
        </a>
        <nav
          aria-label="Mục trang"
          className="no-scrollbar col-span-2 flex min-w-0 gap-1 overflow-x-auto"
        >
          {items.map((item) => {
            const active = item.to === activeTarget;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={(event) => scrollToSection(event, item.to)}
                aria-current={active ? (onNews ? 'page' : 'location') : undefined}
                className={`shrink-0 rounded-lg px-3 py-2 text-body font-medium transition-colors hover:bg-subtle hover:text-fg ${FOCUS} ${active ? 'portal-nav-active' : 'text-fg-secondary'}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
