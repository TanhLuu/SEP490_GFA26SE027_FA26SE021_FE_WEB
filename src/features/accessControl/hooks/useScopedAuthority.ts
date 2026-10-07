import { useCallback } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { liveAuthority, provenAuthority, type Scope } from '../api/governanceApi';
export function useScopedAuthority(scope: Scope) {
  // useAsyncResource reloads when the loader identity changes, so the loader is keyed by the scope.
  const { type, id } = scope;
  const loader = useCallback(
    (signal: AbortSignal) => liveAuthority({ type, id }, signal),
    [type, id],
  );
  const resource = useAsyncResource(loader);
  const verified = resource.status === 'success' && provenAuthority(resource.data, scope);
  return {
    ...resource,
    verified,
    allows: (permission: string) => verified && !!resource.data?.permissions.includes(permission),
  };
}
