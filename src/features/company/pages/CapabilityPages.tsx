import { Navigate, Outlet } from 'react-router';

import { useAuth } from '@/core/auth';
import { accountPaths } from '@/features/account';

/**
 * Association area gate: renders only for an IAM-resolved TENANT scope. Anything else returns to the
 * account page; businesses never get here because they use the mobile app.
 */
export function ScopeGate({ type }: { type: 'TENANT' }) {
  const { accessContext } = useAuth();
  return accessContext.status === 'resolved' &&
    accessContext.scopeType === type &&
    accessContext.scopeId ? (
    <Outlet />
  ) : (
    <Navigate to={accountPaths.home} replace />
  );
}
