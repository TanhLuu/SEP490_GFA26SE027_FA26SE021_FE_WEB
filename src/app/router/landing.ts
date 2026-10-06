import type { AuthSnapshot } from '@/core/auth';
import { accountPaths } from '@/features/account';

export const surfacePaths = {
  superAdmin: '/admin',
} as const;

/**
 * Product surface for the signed-in account, derived only from the IAM-resolved SYSTEM role (never
 * from user input). Accounts whose surface IAM cannot resolve yet land on their account page.
 */
export function resolveLandingPath(snapshot: AuthSnapshot): string {
  switch (snapshot.activeSystemRole) {
    case 'SUPER_ADMIN':
      return surfacePaths.superAdmin;
    default:
      return accountPaths.home;
  }
}
