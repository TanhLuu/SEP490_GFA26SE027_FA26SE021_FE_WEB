import type { AccessContext } from '@/core/auth';
import type { SystemRole } from '@/core/permissions';
import { accountPaths } from '@/features/account';

/** Root path of each SYSTEM role's Web application area. */
export const surfacePaths: Readonly<Record<SystemRole, string>> = {
  SUPER_ADMIN: '/admin',
  ASSOCIATION_ADMIN: '/association',
  BUSINESS_OWNER: '/business',
};

/**
 * The one place that maps the authenticated account to its application area. Only an IAM-resolved
 * context routes into a role area; an unresolved context (current Backend discovery gap) falls back
 * to the neutral account page. Nothing is inferred from email, URL or user choice.
 */
export function resolveLandingPath(accessContext: AccessContext): string {
  return accessContext.status === 'resolved'
    ? accessContext.role === 'CUSTOM'
      ? '/association'
      : surfacePaths[accessContext.role]
    : accountPaths.home;
}
