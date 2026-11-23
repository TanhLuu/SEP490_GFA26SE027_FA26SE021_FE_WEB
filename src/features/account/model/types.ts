// Response/request shapes of the IAM self-service endpoints (`/api/accounts/me/**`).

/** IAM `UpdateProfileRequest`: only these two members are accepted (unknown members → 400). */
export interface UpdateProfileRequestDto {
  displayName: string;
  /** `null` clears the phone number. */
  phone: string | null;
}

/** IAM `SessionView`. The list also contains ended sessions. */
export interface SessionDto {
  sessionId: string;
  deviceId: string | null;
  deviceName: string | null;
  platform: string | null;
  browser: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastSeenAt: string;
  idleExpiresAt: string;
  absoluteExpiresAt: string;
  mfaVerified: boolean;
  revokedAt: string | null;
  isCurrent: boolean;
}

/** IAM `DeviceView`. Devices exist only when a client sent a device identifier at login. */
export interface DeviceDto {
  deviceId: string;
  deviceName: string | null;
  platform: string | null;
  browser: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
}

/** IAM `MfaStatus`. */
export interface MfaStatusDto {
  enabled: boolean;
  factorType: string | null;
  verifiedAt: string | null;
  recoveryCodesRemaining: number;
  requiredByPolicy: boolean;
}

/** IAM `MfaSetupResult` (self-service setup and authenticator reset). */
export interface MfaSetupDto {
  factorId: string;
  manualKey: string;
  otpauthUri: string;
  issuer: string;
  accountName: string;
  digits: number;
  period: number;
}

/** IAM `MfaRecoveryResult`. `requiresReauthentication`: IAM revoked every session. */
export interface MfaRecoveryDto {
  recoveryCodes: string[];
  requiresReauthentication: boolean;
}
