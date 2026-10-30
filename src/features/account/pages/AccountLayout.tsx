import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '@/core/auth';
import { onboardingPaths } from '@/features/associationOnboarding';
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
    <div className="management-account-layout mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-h1 text-fg">Tài khoản của tôi</h1>
        <p className="text-body text-fg-secondary">
          Quản lý thông tin cá nhân, bảo mật và phiên đăng nhập BizConnect.
        </p>
      </header>

      <AccountSummary account={account} />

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
      ) : accessContext.status === 'unresolved' ? (
        <Alert tone="info" title="Chưa xác định được quyền truy cập">
          Thử đăng nhập lại hoặc liên hệ quản trị viên. Thông tin tài khoản không tự cấp quyền
          nghiệp vụ.
        </Alert>
      ) : null}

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
                      ? 'border-primary text-primary font-semibold'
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
