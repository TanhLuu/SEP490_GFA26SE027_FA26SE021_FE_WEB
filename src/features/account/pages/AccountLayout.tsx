import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '@/core/auth';
import { onboardingPaths } from '@/features/associationOnboarding';
import { Alert, buttonClassName, Icon, PageLoader, type IconName } from '@/shared/ui';
import { accountPaths } from '../accountPaths';
import { AccountSummary } from '../components/AccountSummary';
import { useClosedAssociation } from '../model/useClosedAssociation';
import { formatDate } from '@/shared/utils/formatMoney';

const TABS: readonly { to: string; label: string; icon: IconName; end: boolean }[] = [
  { to: accountPaths.home, label: 'Hồ sơ', icon: 'user', end: true },
  { to: accountPaths.security, label: 'Bảo mật', icon: 'lock', end: false },
  { to: accountPaths.sessions, label: 'Phiên & thiết bị', icon: 'device', end: false },
];

/**
 * Account self-service frame. Only needs an authenticated IAM session: it works the same whether
 * or not the account's application access context (role + scope) has been resolved.
 */
export function AccountLayout() {
  const { account, accessContext } = useAuth();
  const closed = useClosedAssociation(accessContext.status === 'unresolved');
  if (!account) return <PageLoader />;
  const association = closed.data;

  return (
    <div className="mx-auto grid w-full max-w-[1280px] items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      {/* The top bar already names the page ("Cài đặt tài khoản"). */}
      <h1 className="sr-only">Tài khoản của tôi</h1>
      <div className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-0">
        <AccountSummary account={account} />
        <nav
          aria-label="Mục tài khoản"
          className="rounded-[14px] border border-border bg-surface p-1.5"
        >
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">
            {TABS.map((tab) => (
              <li key={tab.to} className="shrink-0">
                <NavLink
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    [
                      'flex min-h-10 items-center gap-2.5 rounded-[10px] px-3 text-sm transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                      isActive
                        ? 'bg-primary-subtle font-semibold text-primary'
                        : 'font-medium text-fg-secondary hover:bg-subtle hover:text-fg',
                    ].join(' ')
                  }
                >
                  <Icon name={tab.icon} className="h-[18px] w-[18px] shrink-0" />
                  {tab.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        {accessContext.status === 'onboarding' ? (
          <Alert
            tone="info"
            title={
              accessContext.role === 'ASSOCIATION_ADMIN'
                ? 'Tài khoản quản trị hiệp hội'
                : 'Tài khoản doanh nghiệp'
            }
            action={
              <Link
                to={
                  accessContext.role === 'ASSOCIATION_ADMIN'
                    ? onboardingPaths.registrations
                    : '/business-registration'
                }
                className={buttonClassName('primary')}
              >
                {accessContext.role === 'ASSOCIATION_ADMIN'
                  ? 'Chọn gói cho hiệp hội'
                  : 'Hoàn thiện hồ sơ doanh nghiệp'}
              </Link>
            }
          >
            {accessContext.role === 'ASSOCIATION_ADMIN'
              ? 'Đăng ký và thanh toán gói để hiệp hội bắt đầu hoạt động.'
              : 'Nhập thông tin, tải giấy đăng ký kinh doanh và gửi hồ sơ để Super Admin xét duyệt. Doanh nghiệp hoạt động sau khi được duyệt.'}
          </Alert>
        ) : accessContext.status === 'unresolved' && association ? (
          <Alert
            tone="warning"
            title={
              association.status === 'CLOSING' ? 'Hiệp hội đang được đóng' : 'Hiệp hội đã đóng'
            }
          >
            {association.name} {association.status === 'CLOSING' ? 'đang được đóng' : 'đã đóng'}
            {association.changedAt ? ` từ ${formatDate(association.changedAt)}` : ''}. Tài khoản
            không còn quyền quản trị hiệp hội; hồ sơ, bảo mật và phiên đăng nhập vẫn dùng bình
            thường. Liên hệ quản trị nền tảng nếu cần mở lại hiệp hội.
          </Alert>
        ) : accessContext.status === 'unresolved' && closed.status !== 'loading' ? (
          <Alert tone="info" title="Chưa xác định được quyền truy cập">
            Thử đăng nhập lại hoặc liên hệ quản trị viên. Thông tin tài khoản không tự cấp quyền
            nghiệp vụ.
          </Alert>
        ) : null}

        <Outlet />
      </div>
    </div>
  );
}
