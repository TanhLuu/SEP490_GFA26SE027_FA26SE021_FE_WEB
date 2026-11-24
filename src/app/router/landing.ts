import { isBusinessAccess, type AccessContext } from '@/core/auth';
import type { SystemRole } from '@/core/permissions';
import { accountPaths } from '@/features/account';

/**
 * Businesses use the mobile app only. A business session on the Web lands here: the page signs it out
 * and returns to login with a notice and the app download link.
 */
export const MOBILE_APP_ONLY_PATH = '/mobile-app-only';

/** Root path of each SYSTEM role's Web application area (BUSINESS_OWNER has none on the Web). */
export const surfacePaths: Readonly<Record<SystemRole, string>> = {
  SUPER_ADMIN: '/admin',
  ASSOCIATION_ADMIN: '/association',
  BUSINESS_OWNER: MOBILE_APP_ONLY_PATH,
};

/**
 * The one place that maps the authenticated account to its application area. Only an IAM-resolved
 * context routes into an operational role area. An IAM onboarding identity routes to its own
 * pre-activation flow; an unknown identity falls back to the account page. Nothing is inferred from email, URL or user choice.
 */
export function resolveLandingPath(accessContext: AccessContext): string {
  if (isBusinessAccess(accessContext)) return MOBILE_APP_ONLY_PATH;
  if (accessContext.status === 'onboarding') return '/association-registration';
  return accessContext.status === 'resolved'
    ? accessContext.role === 'CUSTOM'
      ? '/association'
      : surfacePaths[accessContext.role]
    : accountPaths.home;
}
