import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/core/auth';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { Alert } from '@/shared/ui';
import { liveAuthority, provenAuthority } from '../api/governanceApi';
import { AuthorityContext } from '../model/authorityContext';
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
        <ResourceStatus {...resource} showReload={Boolean(resource.error)} />
        {resource.status === 'success' ? (
          <Alert>
            Tài khoản này không có quyền quản trị nền tảng.{' '}
            <NavLink className="text-primary underline" to="/account">
              Về tài khoản
            </NavLink>
          </Alert>
        ) : null}
      </div>
    );
  // Section navigation is provided by the SUPER_ADMIN area shell; each governance page still checks
  // the specific permission it needs from this live PLATFORM authority.
  return (
    <AuthorityContext value={resource.data}>
      <div className="w-full max-w-7xl space-y-6">
        <Outlet />
      </div>
    </AuthorityContext>
  );
}
