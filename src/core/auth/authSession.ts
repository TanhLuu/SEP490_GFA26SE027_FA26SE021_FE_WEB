import type { AuthBridge } from '@/core/api';
import { isAppError } from '@/core/errors';
import { hasSystemRole, SYSTEM_ROLES, type SystemRole } from '@/core/permissions';
import type { IamSessionApi } from './iamSessionApi';
import type { TokenStore } from './tokenStore';
import type {
  AccountProfileDto,
  AuthAccount,
  AuthSnapshot,
  MfaChallenge,
  SignedOutReason,
  TokenPairDto,
} from './types';

const SIGNED_OUT: Omit<AuthSnapshot, 'signedOutReason'> = {
  status: 'unauthenticated',
  account: null,
  activeSystemRole: null,
  pendingChallenge: null,
};

function toAccount(dto: AccountProfileDto): AuthAccount {
  return {
    id: dto.accountId,
    email: dto.email,
    displayName: dto.displayName,
    phone: dto.phone,
    status: dto.status,
    emailVerifiedAt: dto.emailVerifiedAt,
    createdAt: dto.createdAt,
  };
}

/** Refresh failures that mean the session is gone (as opposed to a transient network/server fault). */
function isSessionRejection(error: unknown): boolean {
  return (
    isAppError(error) &&
    (error.category === 'unauthorized' ||
      error.category === 'validation' ||
      error.category === 'forbidden')
  );
}

/**
 * Owns the Web client session: token custody (via TokenStore), the current account and the resolved
 * SYSTEM role. It is a plain observable so React subscribes with useSyncExternalStore and the HTTP
 * client can use it as its AuthBridge without importing React.
 */
export class AuthSession implements AuthBridge {
  private snapshot: AuthSnapshot = { ...SIGNED_OUT, status: 'loading', signedOutReason: null };
  private readonly listeners = new Set<() => void>();
  private refreshInFlight: Promise<string | null> | null = null;
  private bootstrapInFlight: Promise<void> | null = null;

  constructor(
    private readonly tokens: TokenStore,
    private readonly api: IamSessionApi,
  ) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): AuthSnapshot => this.snapshot;

  private update(next: Partial<AuthSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...next };
    this.listeners.forEach((listener) => listener());
  }

  /** Restores a session from the persisted refresh token. Safe to call repeatedly. */
  bootstrap(): Promise<void> {
    this.bootstrapInFlight ??= this.restore();
    return this.bootstrapInFlight;
  }

  private async restore(): Promise<void> {
    if (!this.tokens.hasPersistedSession()) {
      this.update({ ...SIGNED_OUT, signedOutReason: null });
      return;
    }
    try {
      const accessToken = await this.refreshAccessToken();
      if (!accessToken) {
        this.update({ ...SIGNED_OUT, signedOutReason: null });
        return;
      }
      await this.loadAccountContext();
    } catch {
      // Transient failure (network/server). Keep the persisted token so a reload can retry, but do
      // not present a half-restored session.
      this.update({ ...SIGNED_OUT, signedOutReason: null });
    }
  }

  /** Called by the login/MFA flows once IAM has issued a token pair. */
  async establish(pair: TokenPairDto): Promise<void> {
    this.tokens.setPair(pair);
    try {
      await this.loadAccountContext();
    } catch (error) {
      this.tokens.clear();
      this.update({ ...SIGNED_OUT, signedOutReason: null });
      throw error;
    }
  }

  private async loadAccountContext(): Promise<void> {
    const profile = await this.api.getMyProfile();
    const activeSystemRole = await this.resolvePlatformRole();
    this.update({
      status: 'authenticated',
      account: toAccount(profile),
      activeSystemRole,
      pendingChallenge: null,
      signedOutReason: null,
    });
  }

  /**
   * IAM exposes effective roles per scope only. PLATFORM scope needs no scope ID, so SUPER_ADMIN is
   * resolvable here; TENANT/COMPANY IDs are owned by other services (BACKEND CONTRACT GAP, see
   * docs/AUTH-FLOW.md), so ASSOCIATION_ADMIN / BUSINESS_OWNER stay unresolved (null) for now.
   */
  private async resolvePlatformRole(): Promise<SystemRole | null> {
    try {
      const effective = await this.api.getMyEffectivePermissions('PLATFORM', null);
      return SYSTEM_ROLES.find((role) => hasSystemRole(effective.roles, role)) ?? null;
    } catch (error) {
      if (isAppError(error) && error.category === 'unauthorized') throw error;
      return null;
    }
  }

  beginChallenge(challenge: MfaChallenge): void {
    this.update({ pendingChallenge: challenge, signedOutReason: null });
  }

  cancelChallenge(): void {
    this.update({ pendingChallenge: null });
  }

  /** Revokes the current IAM session (best effort) and always clears local state. */
  async logout(scope: 'current' | 'all' = 'current'): Promise<void> {
    try {
      if (this.tokens.hasPersistedSession() || this.tokens.getAccessToken()) {
        await (scope === 'all' ? this.api.logoutAll() : this.api.logout());
      }
    } catch {
      // Local sign-out must succeed even if IAM is unreachable; the refresh token is discarded below.
    } finally {
      this.clearLocal('signed_out');
    }
  }

  private clearLocal(reason: SignedOutReason | null): void {
    this.tokens.clear();
    this.refreshInFlight = null;
    this.update({ ...SIGNED_OUT, signedOutReason: reason });
  }

  // ---- AuthBridge (used by core/api) ----

  getAccessToken(): string | null {
    return this.tokens.getAccessToken();
  }

  /**
   * Single-flight rotation. IAM treats a reused refresh token as theft and revokes the session, so
   * concurrent 401s must share one refresh call.
   */
  refreshAccessToken(): Promise<string | null> {
    this.refreshInFlight ??= this.rotate().finally(() => {
      this.refreshInFlight = null;
    });
    return this.refreshInFlight;
  }

  private async rotate(): Promise<string | null> {
    const refreshToken = this.tokens.getRefreshToken();
    if (!refreshToken) return null;
    try {
      const pair = await this.api.refresh(refreshToken);
      this.tokens.setPair(pair);
      return this.tokens.getAccessToken();
    } catch (error) {
      if (isSessionRejection(error)) {
        this.tokens.clear();
        return null;
      }
      throw error;
    }
  }

  onAuthenticationLost(): void {
    const wasAuthenticated = this.snapshot.status === 'authenticated';
    this.clearLocal(wasAuthenticated ? 'session_expired' : this.snapshot.signedOutReason);
  }
}
