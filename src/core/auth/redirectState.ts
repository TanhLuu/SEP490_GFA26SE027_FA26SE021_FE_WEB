/**
 * Router state carrying the protected location a signed-out user tried to open, so it can be
 * restored after login. Only same-app absolute paths are accepted (no open redirects).
 */
export interface RedirectState {
  from: string;
}

export function createRedirectState(location: { pathname: string; search: string }): RedirectState {
  return { from: `${location.pathname}${location.search}` };
}

export function readRedirectTarget(state: unknown): string | null {
  if (state === null || typeof state !== 'object') return null;
  const from = (state as Record<string, unknown>).from;
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//')) return null;
  return from;
}
