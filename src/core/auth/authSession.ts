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
import type { AuthTabCoordinator } from './authTabCoordinator';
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
  private sessionId: string | null;
  private revision = 0;
  private endingSessionId: string | null = null;

  constructor(
    private readonly tokens: TokenStore,
    private readonly api: IamSessionApi,
    private readonly resolveAccessContext: AccessContextResolver,
    private readonly coordinator: AuthTabCoordinator,
  ) {
    this.sessionId = tokens.getSessionId();
  }

  /** Provider-owned subscription, also reconciled before every authenticated request. */
  synchronizeTabs(): () => void {
    const unsubscribe = this.coordinator.subscribe(() => this.synchronizeSharedSession());
    this.synchronizeSharedSession();
    return unsubscribe;
  }

  private synchronizeSharedSession(): void {
    const next = this.tokens.getSessionId();
    if (next && next === this.endingSessionId) return;
    if (next === this.sessionId) return; // Rotation of the same session needs no new account lookup.
    this.resetLocal(next ? null : 'signed_out');
    this.sessionId = next;
    if (next) {
      this.update({ status: 'loading' });
      void this.bootstrap();
    }
  }

  private isCurrent(sessionId: string | null, revision: number): boolean {
    return (
      this.revision === revision &&
      this.sessionId === sessionId &&
      this.tokens.getSessionId() === sessionId
    );
  }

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
    if (!this.bootstrapInFlight) {
      const job = this.restore().finally(() => {
        if (this.bootstrapInFlight === job) this.bootstrapInFlight = null;
      });
      this.bootstrapInFlight = job;
    }
    return this.bootstrapInFlight;
  }

  private async restore(): Promise<void> {
    const sessionId = this.sessionId;
    const revision = this.revision;
    if (!this.tokens.hasPersistedSession()) {
      this.update({ ...SIGNED_OUT, signedOutReason: null });
      return;
    }
    try {
      const accessToken = this.tokens.getAccessToken() ?? (await this.refreshAccessToken());
      if (!this.isCurrent(sessionId, revision)) return;
      if (!accessToken) {
        this.update({ ...SIGNED_OUT, signedOutReason: null });
        return;
      }
      await this.loadAccountContext(sessionId, revision);
    } catch {
      // Transient failure (network/server). Keep the persisted token so a reload can retry, but do
      // not present a half-restored session.
      if (this.isCurrent(sessionId, revision))
        this.update({ ...SIGNED_OUT, signedOutReason: null });
    }
  }

  /** Called by the login/MFA flows once IAM has issued a token pair. */
  async establish(pair: TokenPairDto, recoveryCodes?: readonly string[]): Promise<void> {
    const revision = ++this.revision;
    this.refreshInFlight = null;
    this.bootstrapInFlight = null;
    await this.coordinator.exclusive(async () => {
      if (revision !== this.revision) return;
      if (this.sessionId && this.sessionId !== pair.sessionId) void stopAllHubs();
      this.tokens.setPair(pair);
      this.endingSessionId = null;
      this.sessionId = pair.sessionId;
      this.update({ ...SIGNED_OUT, status: 'loading', signedOutReason: null });
    });
    if (!this.isCurrent(pair.sessionId, revision)) return;
    try {
      if (await this.loadAccountContext(pair.sessionId, revision)) {
        this.update({ recoveryCodes: recoveryCodes ?? null });
      }
    } catch (error) {
      if (this.isCurrent(pair.sessionId, revision)) await this.clearLocal(null);
      throw error;
    }
  }

  private async loadAccountContext(sessionId: string | null, revision: number): Promise<boolean> {
    const profile = await this.api.getMyProfile();
    if (!this.isCurrent(sessionId, revision)) return false;
    const accessContext = accessContextWithOnboarding(await this.resolveAccessContext(), profile);
    if (!this.isCurrent(sessionId, revision)) return false;
    this.update({
      status: 'authenticated',
      account: toAccount(profile),
      accessContext,
      pendingChallenge: null,
      signedOutReason: null,
    });
    return true;
  }

  /**
   * Re-runs IAM access discovery for the signed-in account (for example once a just-approved Company
   * owner assignment exists). Only IAM's answer is applied, and only to the same account's session;
   * a session that ended or changed meanwhile is left untouched.
   */
  async refreshAccessContext(): Promise<AccessContext> {
    if (this.snapshot.status !== 'authenticated') return UNRESOLVED_ACCESS;
    const sessionId = this.sessionId;
    const revision = this.revision;
    const accountId = this.snapshot.account?.id;
    const profile = await this.api.getMyProfile();
    const accessContext = accessContextWithOnboarding(await this.resolveAccessContext(), profile);
    if (
      this.isCurrent(sessionId, revision) &&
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
    const sessionId = this.sessionId;
    const revision = this.revision;
    const accountId = this.snapshot.account?.id;
    const dto = await this.api.getMyEffectivePermissions(scopeType, scopeId);
    const accessContext = accessContextFromEffectivePermissions(dto);
    if (
      !this.isCurrent(sessionId, revision) ||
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
    this.synchronizeSharedSession();
    const sessionId = this.sessionId;
    let request: Promise<void> | undefined;
    try {
      // Do not hold the cross-tab lock while logout's HTTP client may itself need a refresh.
      if (sessionId && !this.tokens.getAccessToken()) await this.refreshAccessToken();
      if (sessionId && this.sessionId === sessionId) {
        request = scope === 'all' ? this.api.logoutAll() : this.api.logout();
      }
    } catch {
      // Best-effort remote revocation; local sign-out still takes effect.
    }
    if (this.sessionId !== sessionId) return;
    const cleared = this.clearLocal('signed_out');
    await Promise.all([request?.catch(() => undefined), cleared]);
  }

  /** Applies an account profile returned by IAM (for example after PATCH /api/accounts/me). */
  updateAccount(profile: AccountProfileDto): void {
    if (this.snapshot.status !== 'authenticated' || this.snapshot.account?.id !== profile.accountId)
      return;
    this.update({ account: toAccount(profile) });
  }

  /**
   * IAM already revoked this session: with every other one after a password change or MFA
   * enable/reset/disable, or alone with its device. Only local state is left to clear.
   */
  endAfterSecurityChange(reason: 'security_changed' | 'device_revoked' = 'security_changed'): void {
    void this.clearLocal(reason);
  }

  private clearLocal(reason: SignedOutReason | null): Promise<void> {
    const sessionId = this.sessionId;
    this.endingSessionId = sessionId;
    this.resetLocal(reason);
    return this.coordinator
      .exclusive(async () => {
        // A late failure/sign-out from one account must not remove a newer sign-in.
        if (sessionId && this.tokens.getSessionId() === sessionId) this.tokens.clear();
      })
      .catch(() => {
        // Without Web Locks refresh is disabled; clearing the matching session remains safe.
        if (sessionId && this.tokens.getSessionId() === sessionId) this.tokens.clear();
      })
      .finally(() => {
        if (this.endingSessionId === sessionId) this.endingSessionId = null;
      });
  }

  private resetLocal(reason: SignedOutReason | null): void {
    this.revision++;
    this.sessionId = null;
    this.tokens.clearAccessToken();
    this.refreshInFlight = null;
    this.bootstrapInFlight = null;
    // Realtime connections must not outlive the signed-in identity.
    void stopAllHubs();
    this.update({ ...SIGNED_OUT, signedOutReason: reason });
  }

  // ---- AuthBridge (used by core/api) ----

  getAccessToken(): string | null {
    this.synchronizeSharedSession();
    return this.tokens.getAccessToken();
  }

  getSessionId(): string | null {
    return this.tokens.getSessionId() === this.sessionId ? this.sessionId : null;
  }

  /**
   * Single-flight rotation. IAM treats a reused refresh token as theft and revokes the session, so
   * concurrent 401s must share one refresh call.
   */
  refreshAccessToken(): Promise<string | null> {
    this.synchronizeSharedSession();
    if (!this.sessionId) return Promise.resolve(null);
    if (!this.refreshInFlight) {
      const sessionId = this.sessionId;
      const revision = this.revision;
      const job = this.coordinator
        .exclusive(() => this.rotate(sessionId, revision))
        .finally(() => {
          if (this.refreshInFlight === job) this.refreshInFlight = null;
        });
      this.refreshInFlight = job;
    }
    return this.refreshInFlight;
  }

  private async rotate(sessionId: string | null, revision: number): Promise<string | null> {
    if (!sessionId || !this.isCurrent(sessionId, revision)) return null;
    const refreshToken = this.tokens.getRefreshToken();
    if (!refreshToken) return null;
    try {
      const pair = await this.api.refresh(refreshToken);
      if (!this.isCurrent(sessionId, revision) || this.tokens.getRefreshToken() !== refreshToken)
        return null;
      this.tokens.setPair(pair);
      return this.tokens.getAccessToken();
    } catch (error) {
      if (isSessionRejection(error)) {
        if (this.isCurrent(sessionId, revision)) {
          this.tokens.clear();
          this.resetLocal('session_expired');
        }
        return null;
      }
      throw error;
    }
  }

  onAuthenticationLost(): void {
    if (this.tokens.getSessionId() !== this.sessionId) {
      this.synchronizeSharedSession();
      return;
    }
    const wasAuthenticated = this.snapshot.status === 'authenticated';
    void this.clearLocal(wasAuthenticated ? 'session_expired' : this.snapshot.signedOutReason);
  }
}
