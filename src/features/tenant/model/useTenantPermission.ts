import { useAuth } from '@/core/auth';

/** Navigation/action visibility only; Platform checks live IAM authority on every request. */
export function useTenantPermission(permission: string): boolean {
  const { accessContext } = useAuth();
  return (
    accessContext.status === 'resolved' &&
    accessContext.scopeType === 'TENANT' &&
    (accessContext.role === 'ASSOCIATION_ADMIN' ||
      (accessContext.role === 'CUSTOM' && accessContext.permissions.includes(permission)))
  );
}
