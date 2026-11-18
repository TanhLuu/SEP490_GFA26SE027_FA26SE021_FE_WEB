import { useCallback, useState } from 'react';
import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { usePlatformAuthority } from './authorityContext';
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
  const inherited = usePlatformAuthority();
  const [refresh, setRefresh] = useState(0);
  // GovernanceLayout has just verified this scope. Explicit reloads still query IAM again.
  const reuseInherited = refresh === 0 && provenAuthority(inherited, scope, requiredRole);
  const loader = useCallback(
    (signal: AbortSignal) =>
      reuseInherited && inherited
        ? Promise.resolve(inherited)
        : liveAuthority({ type, id }, signal),
    [type, id, reuseInherited, inherited],
  );
  const resource = useAsyncResource(loader, refresh);
  const verified =
    resource.status === 'success' && provenAuthority(resource.data, scope, requiredRole);
  return {
    ...resource,
    reload: () => setRefresh((value) => value + 1),
    verified,
    allows: (permission: string) =>
      verified &&
      (!blocked || permission.endsWith('.read')) &&
      !!resource.data?.permissions.includes(permission),
  };
}
