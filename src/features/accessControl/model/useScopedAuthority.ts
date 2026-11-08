import { useCallback } from 'react';
import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  liveAuthority,
  provenAuthority,
  type GovernanceRole,
  type Scope,
} from '../api/governanceApi';
export function useScopedAuthority(scope: Scope, requiredRole: GovernanceRole = 'SUPER_ADMIN') {
  // useAsyncResource reloads when the loader identity changes, so the loader is keyed by the scope.
  const { type, id } = scope;
  const blocked = useMutationsBlocked();
  const loader = useCallback(
    (signal: AbortSignal) => liveAuthority({ type, id }, signal),
    [type, id],
  );
  const resource = useAsyncResource(loader);
  const verified =
    resource.status === 'success' && provenAuthority(resource.data, scope, requiredRole);
  return {
    ...resource,
    verified,
    allows: (permission: string) =>
      verified &&
      (!blocked || permission.endsWith('.read')) &&
      !!resource.data?.permissions.includes(permission),
  };
}
