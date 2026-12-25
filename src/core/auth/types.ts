import type { EffectiveRole, ScopeType, SystemRole } from '@/core/permissions';

export type { ScopeType };

/** IAM `TokenPair` response DTO. */
export interface TokenPairDto {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
  sessionId: string;
}

/** IAM `AccountStatus` enum. */
export type AccountStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED';

/** IAM `AccountProfile` response DTO (`GET /api/accounts/me`). */
export interface AccountProfileDto {
  accountId: string;
  email: string;
  displayName: string;
  phone: string | null;
  status: AccountStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Account identity before scoped authorization; never grants permissions. */
  onboardingRole?: 'ASSOCIATION_ADMIN' | 'BUSINESS_OWNER' | null;
}

/** IAM `EffectivePermissions` response DTO (`GET /api/accounts/me/permissions`). */
export interface EffectivePermissionsDto {
  scopeType: ScopeType;
  scopeId: string | null;
  roles: EffectiveRole[];
  permissions: string[];
  mfaVerified: boolean;
}

/** Client-side account model; deliberately decoupled from the IAM DTO shape. */
export interface AuthAccount {
  id: string;
  email: string;
  displayName: string;
  phone: string | null;
  status: AccountStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
  onboardingRole?: 'ASSOCIATION_ADMIN' | 'BUSINESS_OWNER' | null;
}

/** Pending login MFA step. Held in memory only; never written to storage or the URL. */
export interface MfaChallenge {
  kind: 'verify' | 'enroll' | 'password-change';
  challengeToken: string;
  expiresAt: string;
  availableMethods: string[];
}

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

/**
 * Why the user is currently signed out; drives informational notices on the login page.
 * `security_changed`: IAM revoked every session after a password/MFA change made by the user.
 * `device_revoked`: the user revoked the device this browser runs on; other devices stay signed in.
 */
export type SignedOutReason =
  'signed_out' | 'session_expired' | 'security_changed' | 'device_revoked';

export interface AuthSnapshot {
  status: AuthStatus;
  account: AuthAccount | null;
  /** Application context (role + scope) resolved from IAM; never inferred on the client. */
  accessContext: AccessContext;
  pendingChallenge: MfaChallenge | null;
  recoveryCodes: readonly string[] | null;
  signedOutReason: SignedOutReason | null;
}

/**
 * Which product application the signed-in account may enter. `resolved` only when IAM reported the
 * SYSTEM role or CUSTOM tenant assignment for a concrete scope. `onboarding` identifies the
 * pre-activation flow without a scope or permissions. Unknown identities stay unresolved.
 * CUSTOM is a presentation discriminator, not an additional SYSTEM role.
 */
export type AccessContext =
  | { status: 'resolved'; role: SystemRole; scopeType: ScopeType; scopeId: string | null }
  | {
      status: 'resolved';
      role: 'CUSTOM';
      scopeType: 'TENANT';
      scopeId: string;
      permissions: readonly string[];
      /** The association's name for the staff role, shown to the account. */
      roleName?: string;
    }
  | { status: 'onboarding'; role: 'ASSOCIATION_ADMIN' | 'BUSINESS_OWNER' }
  | { status: 'unresolved' };
