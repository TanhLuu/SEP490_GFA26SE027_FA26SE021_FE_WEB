import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { liveAuthority, provenAuthority, type Scope } from '../api/governanceApi';
export function useScopedAuthority(scope: Scope) {
  const resource = useAsyncResource((signal) => liveAuthority(scope, signal));
  const verified = resource.status === 'success' && provenAuthority(resource.data, scope);
  return {
    ...resource,
    verified,
    allows: (permission: string) => verified && !!resource.data?.permissions.includes(permission),
  };
}
