import type { AppError } from './AppError';

/**
 * ProblemDetails codes that mean "the bearer token or its session is not valid". IAM answers its
 * authentication challenge with `UNAUTHORIZED`; downstream services that verify the IAM token use
 * `UNAUTHORIZED` or `UNAUTHENTICATED`. A 401 without any code is an infrastructure challenge (for
 * example the default JWT bearer handler) and is treated the same way.
 */
const SESSION_CHALLENGE_CODES: ReadonlySet<string> = new Set(['UNAUTHORIZED', 'UNAUTHENTICATED']);

/**
 * True only for a 401 that invalidates the current session. IAM also returns 401 for business
 * outcomes of a valid session (CURRENT_PASSWORD_INVALID, MFA_INVALID_CODE,
 * MFA_REAUTHENTICATION_REQUIRED, …): those must reach the form, never trigger refresh or sign-out.
 */
export function isSessionChallenge(error: AppError): boolean {
  return (
    error.status === 401 && (error.code === undefined || SESSION_CHALLENGE_CODES.has(error.code))
  );
}
