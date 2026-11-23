import type { AuthBridge } from '@/core/api';
import { isAppError } from '@/core/errors';
import { stopAllHubs } from '@/core/realtime';
import {
  accessContextFromEffectivePermissions,
  accessContextWithOnboarding,
  UNRESOLVED_ACCESS,
  type AccessContextResolver,
} from './accessContext';
import type { IamSessionApi } from './iamSessionApi';
import type { TokenStore } from './tokenStore';
import type {
  AccessContext,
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
  accessContext: UNRESOLVED_ACCESS,
  pendingChallenge: null,
  recoveryCodes: null,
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
    onboardingRole: dto.onboardingRole ?? null,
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
 * Owns the Web client session: token custody (via TokenStore), the current account and its resolved
 * application access context. It is a plain observable so React subscribes with
 * useSyncExternalStore and the HTTP client can use it as its AuthBridge without importing React.
 */
export class AuthSession implements AuthBridge {
  private snapshot: AuthSnapshot = { ...SIGNED_OUT, status: 'loading', signedOutReason: null };
  private readonly listeners = new Set<() => void>();
  private refreshInFlight: Promise<string | null> | null = null;
  private bootstrapInFlight: Promise<void> | null = null;

  constructor(
    private readonly tokens: TokenStore,
    private readonly api: IamSessionApi,
    private readonly resolveAccessContext: AccessContextResolver,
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
  async establish(pair: TokenPairDto, recoveryCodes?: readonly string[]): Promise<void> {
    this.tokens.setPair(pair);
    this.update({ recoveryCodes: null });
    try {
      await this.loadAccountContext();
      this.update({ recoveryCodes: recoveryCodes ?? null });
    } catch (error) {
      this.tokens.clear();
      this.update({ ...SIGNED_OUT, signedOutReason: null });
      throw error;
    }
  }

  private async loadAccountContext(): Promise<void> {
    const profile = await this.api.getMyProfile();
    const accessContext = accessContextWithOnboarding(await this.resolveAccessContext(), profile);
    this.update({
      status: 'authenticated',
      account: toAccount(profile),
      accessContext,
      pendingChallenge: null,
      signedOutReason: null,
    });
  }

  /**
   * Re-runs IAM access discovery for the signed-in account (for example once a just-approved Company
   * owner assignment exists). Only IAM's answer is applied, and only to the same account's session;
   * a session that ended or changed meanwhile is left untouched.
   */
  async refreshAccessContext(): Promise<AccessContext> {
    if (this.snapshot.status !== 'authenticated') return UNRESOLVED_ACCESS;
    const accountId = this.snapshot.account?.id;
    const profile = await this.api.getMyProfile();
    const accessContext = accessContextWithOnboarding(await this.resolveAccessContext(), profile);
    if (
      this.snapshot.status === 'authenticated' &&
      this.snapshot.account?.id === accountId &&
      profile.accountId === accountId
    ) {
      this.update({ accessContext, account: toAccount(profile) });
    }
    return this.snapshot.accessContext;
  }

  /** The reference selects an IAM evaluation context; only its live answer grants authority. */
  async verifyScope(scopeType: 'COMPANY' | 'TENANT', scopeId: string): Promise<boolean> {
    if (this.snapshot.status !== 'authenticated') return false;
    const accountId = this.snapshot.account?.id;
    const dto = await this.api.getMyEffectivePermissions(scopeType, scopeId);
    const accessContext = accessContextFromEffectivePermissions(dto);
    if (
      dto.scopeType !== scopeType ||
      dto.scopeId?.toLowerCase() !== scopeId.toLowerCase() ||
      accessContext.status !== 'resolved' ||
      this.snapshot.status !== 'authenticated' ||
      this.snapshot.account?.id !== accountId
    )
      return false;
    this.update({ accessContext });
    return true;
  }

  beginChallenge(challenge: MfaChallenge): void {
    this.update({ pendingChallenge: challenge, signedOutReason: null });
  }

  cancelChallenge(): void {
    this.update({ pendingChallenge: null });
  }

  dismissRecoveryCodes(): void {
    this.update({ recoveryCodes: null });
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

  /** Applies an account profile returned by IAM (for example after PATCH /api/accounts/me). */
  updateAccount(profile: AccountProfileDto): void {
    if (this.snapshot.status !== 'authenticated') return;
    this.update({ account: toAccount(profile) });
  }

  /**
   * IAM already revoked every session of the account (password change, MFA enable/reset/disable,
   * revoking this device). Nothing is left to revoke remotely, so only local state is cleared.
   */
  endAfterSecurityChange(): void {
    this.clearLocal('security_changed');
  }

  private clearLocal(reason: SignedOutReason | null): void {
    this.tokens.clear();
    this.refreshInFlight = null;
    // Realtime connections must not outlive the signed-in identity.
    void stopAllHubs();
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
