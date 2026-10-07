import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '@/core/auth';
import { onboardingPaths } from '@/features/associationOnboarding';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { Alert, buttonClassName, PageLoader } from '@/shared/ui';
import { accountPaths } from '../accountPaths';
import { AccountSummary } from '../components/AccountSummary';

const TABS = [
  { to: accountPaths.home, label: 'Hồ sơ', end: true },
  { to: accountPaths.security, label: 'Bảo mật', end: false },
  { to: accountPaths.sessions, label: 'Phiên & thiết bị', end: false },
] as const;

/**
 * Account self-service frame. Only needs an authenticated IAM session: it works the same whether
 * or not the account's application access context (role + scope) has been resolved.
 */
export function AccountLayout() {
  const { account, accessContext } = useAuth();
  if (!account) return <PageLoader />;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-h1 text-fg">Tài khoản của tôi</h1>
        <p className="text-body text-fg-secondary">
          Quản lý thông tin cá nhân, bảo mật và phiên đăng nhập BizConnect.
        </p>
      </header>

      <AccountSummary account={account} />

      {accessContext.status === 'resolved' ? (
        <Alert
          tone="info"
          action={
            <Link to={APP_ENTRY_PATH} className={buttonClassName('primary')}>
              Đến khu vực làm việc
            </Link>
          }
        >
          Bạn có thể tiếp tục tới khu vực làm việc của tài khoản.
        </Alert>
      ) : (
        // Not an authorization failure: the access context simply cannot be discovered yet.
        <Alert
          tone="info"
          title="Ngữ cảnh truy cập ứng dụng chưa khả dụng"
          action={
            <Link to={onboardingPaths.registrations} className={buttonClassName('outline')}>
              Đăng ký hiệp hội
            </Link>
          }
        >
          Hệ thống chưa thể xác định khu vực làm việc cho tài khoản của bạn. Bạn vẫn có thể quản lý
          tài khoản tại đây, hoặc đăng ký đưa hiệp hội của bạn lên BizConnect.
        </Alert>
      )}

      <nav aria-label="Mục tài khoản" className="-mx-1 overflow-x-auto">
        <ul className="flex min-w-max gap-1 border-b border-border px-1">
          {TABS.map((tab) => (
            <li key={tab.to}>
              <NavLink
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  [
                    '-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-body font-medium transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                    isActive
                      ? 'border-primary text-primary'
                      : 'border-transparent text-fg-secondary hover:text-fg',
                  ].join(' ')
                }
              >
                {tab.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <Outlet />
    </div>
  );
}
