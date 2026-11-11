import { BusinessAccountMenu } from './BusinessAccountMenu';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { BusinessAssociationProvider, BusinessAssociationSelector } from '@/features/community';
import { accountPaths } from '@/features/account';
import { DisplayNamesProvider } from '@/features/directory';
import { NotificationBell, useUnreadNotifications } from '@/features/notification';
import { Button, Icon, type IconName } from '@/shared/ui';
import '@/styles/ivory-fonts.css';
import '@/styles/business.css';
import '@/styles/business-motion.css';

const NAVIGATION = [
  { label: 'Trang chủ', items: [{ to: '/business', label: 'Trang chủ', end: true }] },
  { label: 'Doanh nghiệp', items: [{ to: '/business/company', label: 'Doanh nghiệp' }] },
  { label: 'Hiệp hội & gói', items: [{ to: '/business/memberships', label: 'Hiệp hội & gói' }] },
  {
    label: 'Cộng đồng',
    items: [
      { to: '/business/community', label: 'Tổng quan', end: true },
      { to: '/business/community/news', label: 'Tin tức' },
      { to: '/business/community/notices', label: 'Thông báo' },
      { to: '/business/community/surveys', label: 'Khảo sát' },
      { to: '/business/community/voting', label: 'Biểu quyết' },
      { to: '/business/community/events', label: 'Sự kiện' },
    ],
  },
  {
    label: 'Giao thương',
    items: [
      { to: '/business/networking/needs', label: 'Bài đăng B2B' },
      { to: '/business/networking/connections', label: 'Kết nối' },
      { to: '/business/networking/meetings', label: 'Lịch hẹn' },
      { to: '/business/ai-assistant', label: 'Trợ lý AI' },
    ],
  },
];
const isPostWorkspace = (path: string) =>
  /^\/business\/networking\/(needs|my-needs|saved)(\/|$)/.test(path);

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';
const groupClass = `flex min-h-10 items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-body transition-colors duration-200 ${FOCUS}`;
const groupActiveClass = 'bg-primary font-semibold text-fg-on-action shadow-xs';
const groupOpenClass = 'font-semibold text-fg';
const groupIdleClass = 'font-medium text-fg-secondary hover:bg-subtle hover:text-fg';
const itemClass = `block whitespace-nowrap rounded-lg px-3 py-1.5 text-body transition-colors duration-200 ${FOCUS}`;
const itemActiveClass = 'bg-primary-subtle font-semibold text-primary';
const itemIdleClass = 'text-fg-secondary hover:bg-subtle hover:text-fg';
const GROUP_ICONS: Record<string, IconName> = {
  'Trang chủ': 'home',
  'Doanh nghiệp': 'business',
  'Hiệp hội & gói': 'sparkles',
  'Cộng đồng': 'events',
  'Giao thương': 'network',
};

/** Replays a short fade-in on the page at each navigation without remounting it. */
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

function BusinessNotifications() {
  const unread = useUnreadNotifications();
  return <NotificationBell to="/business/inbox" count={unread} />;
}

/** Customer workspace, including registration and personal settings; no administrator sidebar. */
export function BusinessShell({ notice }: { notice?: ReactNode }) {
  const { account } = useAuth();
  return (
    <BusinessAssociationProvider key={account?.id ?? 'guest'}>
      <BusinessShellContent notice={notice} />
    </BusinessAssociationProvider>
  );
}

function BusinessShellContent({ notice }: { notice?: ReactNode }) {
  const { accessContext } = useAuth();
  const session = useAuthSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const editingPost = /^\/business\/networking\/my-needs\/(new|[^/]+\/edit)\/?$/.test(pathname);
  const operational =
    accessContext.status === 'resolved' && accessContext.role === 'BUSINESS_OWNER';
  const onboardingPage =
    pathname.startsWith('/business-registration') ||
    pathname === '/company-access' ||
    pathname === '/membership-access';
  const activeGroup =
    NAVIGATION.find((group) =>
      group.items.some(
        (item) =>
          pathname === item.to ||
          (item.to === '/business/networking/needs' && isPostWorkspace(pathname)) ||
          (item.to === '/business/networking/connections' &&
            pathname.startsWith('/business/networking/companies')) ||
          (!('end' in item && item.end) && pathname.startsWith(item.to + '/')),
      ),
    ) ?? (pathname.startsWith('/business/membership-') ? NAVIGATION[2] : undefined);

  const page = usePageEntrance(pathname);

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    await session.logout();
    navigate('/', { replace: true });
  }

  // One render of every control: a left sidebar on desktop that becomes a top bar on phones.
  return (
    <div className="biz-theme biz-dashboard-theme min-h-dvh bg-page text-fg lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:p-3"
      >
        Bỏ qua đến nội dung chính
      </a>
      <header className="biz-sidebar sticky top-0 z-30 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-surface px-4 py-3 shadow-xs lg:h-dvh lg:w-[17rem] lg:shrink-0 lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-0 lg:border-b-0 lg:border-r lg:p-0 lg:shadow-none">
        <Link
          to={operational ? '/business' : '/business-registration'}
          aria-label="BizConnect — Doanh nghiệp"
          className="order-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus lg:mx-5 lg:mb-4 lg:mt-5 lg:self-start"
        >
          <span className="biz-brand inline-flex items-center gap-2.5">
            <span className="biz-brand-symbol" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <circle cx="6" cy="12" r="2.5" />
                <circle cx="18" cy="6" r="2.5" />
                <circle cx="18" cy="18" r="2.5" />
                <path d="M8.2 11 15.8 7M8.2 13l7.6 4" />
              </svg>
            </span>
            <span className="text-title font-bold tracking-tight">BizConnect</span>
          </span>
        </Link>
        {operational && pathname !== '/business/payments' && !editingPost ? (
          <div className="biz-sidebar-switch order-3 w-full min-w-0 lg:order-2 lg:mb-3 lg:w-auto lg:px-4 [&_button]:max-w-full">
            <BusinessAssociationSelector />
          </div>
        ) : null}
        <nav
          aria-label="Điều hướng Doanh nghiệp"
          className="no-scrollbar order-4 -mx-4 w-[calc(100%+2rem)] overflow-x-auto px-4 lg:order-3 lg:mx-0 lg:w-auto lg:flex-1 lg:overflow-y-auto lg:px-3 lg:py-1"
        >
          <ul className="flex min-w-max gap-1 lg:min-w-0 lg:flex-col">
            {operational
              ? NAVIGATION.map((group) => {
                  const active = activeGroup === group && !onboardingPage;
                  const children = active && group.items.length > 1 ? group.items : [];
                  return (
                    <li key={group.label} className="flex items-center gap-1 lg:block">
                      <Link
                        to={group.items[0]?.to ?? '/business'}
                        aria-current={active ? 'page' : undefined}
                        className={`${groupClass} ${active ? (children.length ? groupOpenClass : groupActiveClass) : groupIdleClass}`}
                      >
                        <Icon
                          name={GROUP_ICONS[group.label] ?? 'layout'}
                          className="h-[1.125rem] w-[1.125rem] shrink-0"
                        />
                        <span className="flex-1">{group.label}</span>
                        {group.items.length > 1 ? (
                          <Icon
                            name="chevron"
                            className={`hidden h-4 w-4 transition-transform duration-200 lg:block ${active ? '' : '-rotate-90'}`}
                          />
                        ) : null}
                      </Link>
                      {children.length ? (
                        <ul
                          aria-label={group.label}
                          className="flex gap-1 lg:my-1 lg:ml-[1.3rem] lg:flex-col lg:gap-0.5 lg:border-l lg:border-border lg:pl-3"
                        >
                          {children.map((item) => (
                            <li key={item.to}>
                              <NavLink
                                to={item.to}
                                end={'end' in item && item.end}
                                className={({ isActive }) =>
                                  `${itemClass} ${
                                    isActive ||
                                    (item.to === '/business/networking/needs' &&
                                      isPostWorkspace(pathname)) ||
                                    (item.to === '/business/networking/connections' &&
                                      pathname.startsWith('/business/networking/companies'))
                                      ? itemActiveClass
                                      : itemIdleClass
                                  }`
                                }
                              >
                                {item.label}
                              </NavLink>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                })
              : null}
            {!operational || onboardingPage ? (
              <li>
                <Link
                  to="/business-registration"
                  aria-current={onboardingPage ? 'page' : undefined}
                  className={`${groupClass} ${onboardingPage ? groupActiveClass : groupIdleClass}`}
                >
                  <Icon name="document" className="h-[1.125rem] w-[1.125rem] shrink-0" />
                  Hồ sơ doanh nghiệp
                </Link>
              </li>
            ) : null}
            {!operational ? (
              <li>
                <NavLink
                  to={accountPaths.home}
                  className={({ isActive }) =>
                    `${groupClass} ${isActive ? groupActiveClass : groupIdleClass}`
                  }
                >
                  <Icon name="user" className="h-[1.125rem] w-[1.125rem] shrink-0" />
                  Tài khoản
                </NavLink>
              </li>
            ) : null}
          </ul>
        </nav>
        <div className="biz-sidebar-footer order-2 ml-auto flex items-center gap-1.5 lg:order-4 lg:ml-0 lg:gap-2 lg:border-t lg:border-border lg:p-3">
          {operational ? (
            <div className="biz-bell">
              <BusinessNotifications />
            </div>
          ) : null}
          <div className="min-w-0 lg:flex-1">
            <BusinessAccountMenu key={pathname} operational={operational} />
          </div>
          <Button
            variant="ghost"
            loading={signingOut}
            onClick={() => void logout()}
            aria-label="Đăng xuất"
            title="Đăng xuất"
            className="!min-h-10 !px-2.5"
          >
            {signingOut ? null : <Icon name="logout" className="h-4 w-4" />}
          </Button>
        </div>
      </header>
      <div className="min-w-0 flex-1">
        <main
          id="main-content"
          tabIndex={-1}
          aria-label="Doanh nghiệp"
          className="mx-auto w-full max-w-6xl px-4 py-6 focus:outline-none md:px-8 md:py-8"
        >
          <DisplayNamesProvider>
            {notice ? <div className="mb-6">{notice}</div> : null}
            <div ref={page}>
              <Outlet />
            </div>
          </DisplayNamesProvider>
        </main>
      </div>
    </div>
  );
}
