import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/core/auth';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { Alert } from '@/shared/ui';
import { liveAuthority, provenAuthority } from '../api/governanceApi';
import { AuthorityContext } from '../hooks/authorityContext';
// Module-level loader: useAsyncResource reloads whenever the loader identity changes.
const loadPlatformAuthority = (signal: AbortSignal) =>
  liveAuthority({ type: 'PLATFORM', id: null }, signal);

export function GovernanceLayout() {
  const { account } = useAuth();
  const { pathname } = useLocation();
  return <LiveLayout key={`${account?.id}.${pathname}`} />;
}
function LiveLayout() {
  const resource = useAsyncResource(loadPlatformAuthority);
  if (
    !provenAuthority(resource.data, { type: 'PLATFORM', id: null }) ||
    resource.status !== 'success'
  )
    return (
      <div className="w-full max-w-4xl space-y-4">
        <ResourceStatus {...resource} />
        <Alert>
          Quyền Super Admin ở PLATFORM chưa được IAM xác nhận.{' '}
          <NavLink className="text-primary underline" to="/account">
            Về tài khoản
          </NavLink>
        </Alert>
      </div>
    );
  const links = [
    ['accounts', 'Tài khoản', 'iam.accounts.read'],
    ['access/roles', 'Vai trò', 'iam.roles.read'],
    ['access/permissions', 'Danh mục quyền', 'iam.permissions.read'],
    ['access/assignments', 'Gán quyền', 'iam.role_assignments.read'],
    ['access/invitations', 'Mời nhân sự', ''],
    ['notifications/email', 'Email', ''],
    ['notifications/templates', 'Mẫu email', ''],
    ['finance/reconciliation', 'Đối soát', ''],
    ['finance/delivery', 'Khôi phục sự kiện', ''],
  ];
  return (
    <AuthorityContext value={resource.data}>
      <div className="w-full max-w-7xl space-y-6">
        <nav
          aria-label="Quản trị và vận hành"
          className="flex flex-wrap gap-2 rounded-lg border border-border bg-surface p-3"
        >
          <NavLink
            to="/admin"
            end
            className={({ isActive }) =>
              `rounded-md px-3 py-2 text-body ${isActive ? 'bg-primary-subtle text-primary' : 'text-fg-secondary'}`
            }
          >
            Tổng quan
          </NavLink>
          {links
            .filter(([, , p]) => !p || resource.data?.permissions.includes(p ?? ''))
            .map(([path, label]) => (
              <NavLink
                key={path}
                to={`/admin/${path}`}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-body ${isActive ? 'bg-primary-subtle text-primary' : 'text-fg-secondary hover:bg-subtle'}`
                }
              >
                {label}
              </NavLink>
            ))}
        </nav>
        <Outlet />
      </div>
    </AuthorityContext>
  );
}
export function GovernanceHome() {
  return (
    <div className="space-y-4">
      <h1 className="text-h1 font-bold">Khu vực quản trị nền tảng</h1>
      <p className="text-body-lg text-fg-secondary">
        Quản lý tài khoản, quyền truy cập, email và đối soát từ các chức năng ở trên.
      </p>
      <Alert>
        Phạm vi TENANT/UNIT chọn trong các màn hình là phạm vi thao tác; quyền luôn được IAM kiểm
        tra trực tiếp.
      </Alert>
    </div>
  );
}
