import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import {
  BusinessAssociationProvider,
  BusinessAssociationSelector,
} from '@/features/community/components/CommunityScopes';
import { accountPaths } from '@/features/account';
import { DisplayNamesProvider } from '@/features/directory/components/DisplayNames';
import { NotificationBell, useUnreadNotifications } from '@/features/notification';
import { BrandMark, Button, Icon } from '@/shared/ui';

const NAVIGATION = [
  { label: 'Trang chủ', items: [{ to: '/business', label: 'Trang chủ', end: true }] },
  { label: 'Doanh nghiệp', items: [{ to: '/business/company', label: 'Doanh nghiệp' }] },
  { label: 'Hiệp hội & gói', items: [{ to: '/business/memberships', label: 'Hiệp hội & gói' }] },
  {
    label: 'Cộng đồng',
    items: [
      { to: '/business/community', label: 'Tổng quan', end: true },
      { to: '/business/community/news', label: 'Tin tức' },
      { to: '/business/community/surveys', label: 'Khảo sát' },
      { to: '/business/community/voting', label: 'Biểu quyết' },
      { to: '/business/community/events', label: 'Sự kiện' },
    ],
  },
  {
    label: 'Giao thương',
    items: [
      { to: '/business/networking', label: 'Tổng quan', end: true },
      { to: '/business/networking/needs', label: 'Bài đăng B2B' },
      { to: '/business/networking/connections', label: 'Kết nối' },
      { to: '/business/networking/companies', label: 'Danh bạ' },
      { to: '/business/networking/meetings', label: 'Lịch hẹn' },
      { to: '/business/networking/cards', label: 'Danh thiếp' },
      { to: '/business/ai-assistant', label: 'Trợ lý AI' },
    ],
  },
  { label: 'Thanh toán', items: [{ to: '/business/payments', label: 'Thanh toán' }] },
  { label: 'Hỗ trợ', items: [{ to: '/business/support', label: 'Hỗ trợ' }] },
];
const linkClass =
  'inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';
const activeClass = 'border-primary text-primary';
const inactiveClass = 'border-transparent text-fg-secondary hover:border-border hover:text-fg';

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
  const { account, accessContext } = useAuth();
  const session = useAuthSession();
  const { pathname } = useLocation();
  const [signingOut, setSigningOut] = useState(false);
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
          (!('end' in item && item.end) && pathname.startsWith(item.to + '/')),
      ),
    ) ?? (pathname.startsWith('/business/membership-') ? NAVIGATION[2] : undefined);

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    await session.logout();
  }

  return (
    <div className="min-h-dvh bg-page text-fg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:p-3"
      >
        Bỏ qua đến nội dung chính
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-surface shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <Link
            to={operational ? '/business' : '/business-registration'}
            aria-label="BizConnect — Doanh nghiệp"
          >
            <BrandMark />
          </Link>
          <div className="flex max-w-full flex-wrap items-center justify-end gap-2">
            {operational ? <BusinessNotifications /> : null}
            <Link
              to={accountPaths.home}
              aria-label="Tài khoản của tôi"
              className="inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-body hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-subtle text-primary">
                <Icon name="user" className="h-4 w-4" />
              </span>
              <span className="max-w-24 truncate sm:max-w-40">
                {account?.displayName || 'Tài khoản của tôi'}
              </span>
            </Link>
            <Button variant="outline" loading={signingOut} onClick={() => void logout()}>
              <Icon name="logout" className="h-4 w-4" />
              Đăng xuất
            </Button>
          </div>
        </div>
        <nav
          aria-label="Điều hướng Doanh nghiệp"
          className="mx-auto max-w-7xl overflow-x-auto px-4 md:px-6"
        >
          <div className="flex min-w-max gap-1">
            {operational
              ? NAVIGATION.map((group) => (
                  <Link
                    key={group.label}
                    to={group.items[0]?.to ?? '/business'}
                    aria-current={activeGroup === group && !onboardingPage ? 'page' : undefined}
                    className={
                      linkClass +
                      ' ' +
                      (activeGroup === group && !onboardingPage ? activeClass : inactiveClass)
                    }
                  >
                    {group.label}
                  </Link>
                ))
              : null}
            {!operational || onboardingPage ? (
              <Link
                to="/business-registration"
                aria-current={onboardingPage ? 'page' : undefined}
                className={linkClass + ' ' + (onboardingPage ? activeClass : inactiveClass)}
              >
                Hồ sơ doanh nghiệp
              </Link>
            ) : null}
            {!operational ? (
              <NavLink
                to={accountPaths.home}
                className={({ isActive }) =>
                  linkClass + ' ' + (isActive ? activeClass : inactiveClass)
                }
              >
                Tài khoản
              </NavLink>
            ) : null}
          </div>
        </nav>
        {!onboardingPage && activeGroup && activeGroup.items.length > 1 ? (
          <nav aria-label={activeGroup.label} className="border-t border-border bg-page">
            <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 md:px-6">
              {activeGroup.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={'end' in item && item.end}
                  className={({ isActive }) =>
                    linkClass + ' ' + (isActive ? activeClass : inactiveClass)
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </nav>
        ) : null}
        {operational ? (
          <div className="border-t border-border bg-page">
            <div className="mx-auto max-w-7xl px-4 py-3 md:px-6">
              <BusinessAssociationSelector />
            </div>
          </div>
        ) : null}
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        aria-label="Doanh nghiệp"
        className="mx-auto w-full max-w-7xl px-4 py-6 focus:outline-none md:px-6 md:py-8"
      >
        <DisplayNamesProvider>
          {notice ? <div className="mb-6">{notice}</div> : null}
          <Outlet />
        </DisplayNamesProvider>
      </main>
    </div>
  );
}
