import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { createRedirectState, readRedirectTarget, useAuth } from '@/core/auth';
import { staffCanOpen } from '@/features/tenant/model/staffAccess';
import type { SystemRole } from '@/core/permissions';
import { accountPaths } from '@/features/account';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { Button, PageLoader, StatusPanel } from '@/shared/ui';
import { resolveLandingPath } from './landing';

// Route guards shape navigation only (UX). IAM and each backend service enforce authorization.

const RESTORING_LABEL = 'Đang khôi phục phiên đăng nhập…';

/** Signed-out users are sent to login with the requested location preserved for restoration. */
export function RequireAuth() {
  const auth = useAuth();
  const location = useLocation();
  if (auth.status === 'loading') return <PageLoader label={RESTORING_LABEL} />;
  if (auth.status !== 'authenticated') {
    return <Navigate to={authPaths.login} replace state={createRedirectState(location)} />;
  }
  return <Outlet />;
}

/** Login/registration pages: a signed-in user continues to the restored target or their surface. */
export function GuestOnly() {
  const auth = useAuth();
  const location = useLocation();
  if (auth.status === 'loading') return <PageLoader label={RESTORING_LABEL} />;
  if (auth.status === 'authenticated') {
    return (
      <Navigate
        to={readRedirectTarget(location.state) ?? resolveLandingPath(auth.accessContext)}
        replace
      />
    );
  }
  return <Outlet />;
}

/**
 * Role area gate, evaluated only against the IAM-resolved access context (never the URL).
 * - unresolved context: Backend cannot tell yet, so this is not a denial; fall back to `/account`.
 * - resolved to another role: show the 403 state with a way back to the account's own area.
 * Must be nested inside RequireAuth.
 */
export function RequireSystemRole({ role }: { role: SystemRole }) {
  const { accessContext } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  if (accessContext.status === 'unresolved') return <Navigate to={accountPaths.home} replace />;
  const staffAllowed =
    role === 'ASSOCIATION_ADMIN' &&
    accessContext.role === 'CUSTOM' &&
    staffCanOpen(location.pathname, accessContext.permissions);
  if (accessContext.role !== role && !staffAllowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page px-4">
        <StatusPanel
          icon="lock"
          eyebrow="403"
          title="Bạn không có quyền truy cập trang này."
          description="Khu vực này không thuộc phạm vi tài khoản của bạn."
          actions={
            <Button onClick={() => void navigate(APP_ENTRY_PATH, { replace: true })}>
              Quay lại
            </Button>
          }
        />
      </div>
    );
  }
  return <Outlet />;
}

/** `/app` entry: resolves the signed-in account's product surface, or sends guests to login. */
export function AppEntry() {
  const auth = useAuth();
  if (auth.status === 'loading') return <PageLoader label={RESTORING_LABEL} />;
  if (auth.status !== 'authenticated') return <Navigate to={authPaths.login} replace />;
  return <Navigate to={resolveLandingPath(auth.accessContext)} replace />;
}
