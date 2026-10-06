import type { EffectiveRole, SystemRole } from '@/core/permissions';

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
export type AccountStatus =
  'PENDING_VERIFICATION' | 'ACTIVE' | 'LOCKED' | 'SUSPENDED' | 'DEACTIVATED';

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
}

/** IAM `ScopeType` enum. */
export type ScopeType = 'PLATFORM' | 'TENANT' | 'UNIT' | 'COMPANY';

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
}

/** Pending login MFA step. Held in memory only; never written to storage or the URL. */
export interface MfaChallenge {
  kind: 'verify' | 'enroll';
  challengeToken: string;
  expiresAt: string;
  availableMethods: string[];
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

/** Why the user is currently signed out; drives informational notices on the login page. */
export type SignedOutReason = 'signed_out' | 'session_expired';

export interface AuthSnapshot {
  status: AuthStatus;
  account: AuthAccount | null;
  /**
   * SYSTEM role resolved from IAM. Null when IAM alone cannot establish it (Tenant/Company scope IDs
   * are owned by other services) — see docs/AUTH-FLOW.md "Surface resolution".
   */
  activeSystemRole: SystemRole | null;
  pendingChallenge: MfaChallenge | null;
  signedOutReason: SignedOutReason | null;
}
