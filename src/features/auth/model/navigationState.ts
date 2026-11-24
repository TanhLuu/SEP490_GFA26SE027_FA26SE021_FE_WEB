import { readRedirectTarget } from '@/core/auth';

/** One-shot notices shown on the login page after another auth flow completes. */
export type LoginNotice =
  'email_verified' | 'password_reset' | 'initial_password_changed' | 'business_mobile_only';

export interface AuthNavigationState {
  /** Protected path to restore after login (see core/auth redirectState). */
  from?: string;
  notice?: LoginNotice;
  /** Pre-fills an email field. Router state lives in memory/history only, never in the URL. */
  email?: string;
}

const NOTICES: readonly LoginNotice[] = [
  'email_verified',
  'password_reset',
  'initial_password_changed',
  'business_mobile_only',
];

export function readAuthNavigationState(state: unknown): AuthNavigationState {
  if (state === null || typeof state !== 'object') return {};
  const record = state as Record<string, unknown>;
  const notice = NOTICES.find((value) => value === record.notice);
  return {
    from: readRedirectTarget(state) ?? undefined,
    notice,
    email: typeof record.email === 'string' ? record.email : undefined,
  };
}
