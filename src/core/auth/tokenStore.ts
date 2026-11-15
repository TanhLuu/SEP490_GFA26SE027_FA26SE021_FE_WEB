import type { KeyValueStore } from '@/core/storage';
import type { TokenPairDto } from './types';

const PERSISTED_SESSION_KEY = 'bizconnect.iam.session';
/** Treat the access token as expired slightly early so requests do not race the JWT lifetime. */
const ACCESS_TOKEN_SKEW_MS = 30_000;

interface PersistedSession {
  refreshToken: string;
  refreshTokenExpiresAt: string;
  sessionId: string;
}

function isPersistedSession(value: unknown): value is PersistedSession {
  if (value === null || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.refreshToken === 'string' &&
    typeof record.refreshTokenExpiresAt === 'string' &&
    typeof record.sessionId === 'string'
  );
}

/**
 * Token custody for the Web client.
 * - Access token: memory only.
 * - Refresh token: tab-scoped persisted store, so a reload in the same tab can restore the session
 *   (IAM returns refresh tokens in JSON; no HttpOnly-cookie flow exists yet).
 */
export class TokenStore {
  private accessToken: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly persisted: KeyValueStore,
    private readonly now: () => number = Date.now,
  ) {}

  /** Replaces both tokens atomically; the previous refresh token is never reused. */
  setPair(pair: TokenPairDto): void {
    this.accessToken = {
      value: pair.accessToken,
      expiresAt: Date.parse(pair.accessTokenExpiresAt),
    };
    const session: PersistedSession = {
      refreshToken: pair.refreshToken,
      refreshTokenExpiresAt: pair.refreshTokenExpiresAt,
      sessionId: pair.sessionId,
    };
    this.persisted.set(PERSISTED_SESSION_KEY, JSON.stringify(session));
  }

  getAccessToken(): string | null {
    if (!this.accessToken) return null;
    if (this.accessToken.expiresAt - ACCESS_TOKEN_SKEW_MS <= this.now()) return null;
    return this.accessToken.value;
  }

  getRefreshToken(): string | null {
    const raw = this.persisted.get(PERSISTED_SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isPersistedSession(parsed)) throw new Error('Malformed session');
      if (Date.parse(parsed.refreshTokenExpiresAt) <= this.now()) throw new Error('Expired');
      return parsed.refreshToken;
    } catch {
      this.persisted.remove(PERSISTED_SESSION_KEY);
      return null;
    }
  }

  hasPersistedSession(): boolean {
    return this.getRefreshToken() !== null;
  }

  clear(): void {
    this.accessToken = null;
    this.persisted.remove(PERSISTED_SESSION_KEY);
  }
}

/** The IAM session of this tab, or null when signed out: lets a page remember something for one sign-in only. */
export function currentSessionId(persisted: KeyValueStore): string | null {
  try {
    const value: unknown = JSON.parse(persisted.get(PERSISTED_SESSION_KEY) ?? 'null');
    return isPersistedSession(value) ? value.sessionId : null;
  } catch {
    return null;
  }
}
