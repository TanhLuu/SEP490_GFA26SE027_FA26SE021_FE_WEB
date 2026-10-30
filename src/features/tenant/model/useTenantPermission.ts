import { useAuth } from '@/core/auth';
import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';

/** Navigation/action visibility only; Platform checks live IAM authority on every request. */
export function useTenantPermission(permission: string): boolean {
  const { accessContext } = useAuth();
  const blocked = useMutationsBlocked();
  return (
    (!blocked || permission.endsWith('_READ')) &&
    accessContext.status === 'resolved' &&
    accessContext.scopeType === 'TENANT' &&
    (accessContext.role === 'ASSOCIATION_ADMIN' ||
      (accessContext.role === 'CUSTOM' && accessContext.permissions.includes(permission)))
  );
}
