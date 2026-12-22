import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import {
  createRedirectState,
  isBusinessAccess,
  readRedirectTarget,
  useAuth,
  useAuthSession,
} from '@/core/auth';
import { staffCanOpen } from '@/features/tenant';
import type { SystemRole } from '@/core/permissions';
import { authPaths } from '@/features/auth';
import { PageLoader } from '@/shared/ui';
import { MOBILE_APP_ONLY_PATH, resolveLandingPath } from './landing';
import { ForbiddenPage } from './statusPages';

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
  if (isBusinessAccess(auth.accessContext)) return <Navigate to={MOBILE_APP_ONLY_PATH} replace />;
  return <Outlet />;
}

/**
 * `/mobile-app-only`: a business session ends here. It is signed out, then login explains that businesses
 * use the mobile app and offers the download. Any other signed-in account keeps its session and goes to its own area.
 */
export function MobileAppOnly() {
  const auth = useAuth();
  const session = useAuthSession();
  const business = auth.status === 'authenticated' && isBusinessAccess(auth.accessContext);
  useEffect(() => {
    if (business) void session.logout();
  }, [business, session]);
  if (auth.status === 'unauthenticated')
    return <Navigate to={authPaths.login} replace state={{ notice: 'business_mobile_only' }} />;
  if (auth.status === 'authenticated' && !business)
    return <Navigate to={resolveLandingPath(auth.accessContext)} replace />;
  return <PageLoader label="Đang chuyển sang ứng dụng di động…" />;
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
 * - no scoped grant: return to the IAM-identified onboarding flow, or `/account` if unknown.
 * - resolved to another role: show the 403 state with a way back to the account's own area.
 * Must be nested inside RequireAuth.
 */
export function RequireSystemRole({ role }: { role: SystemRole }) {
  const { accessContext } = useAuth();
  const location = useLocation();
  if (accessContext.status !== 'resolved')
    return <Navigate to={resolveLandingPath(accessContext)} replace />;
  const staffAllowed =
    role === 'ASSOCIATION_ADMIN' &&
    accessContext.role === 'CUSTOM' &&
    staffCanOpen(location.pathname, accessContext.permissions);
  if (accessContext.role !== role && !staffAllowed) {
    return <ForbiddenPage />;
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
