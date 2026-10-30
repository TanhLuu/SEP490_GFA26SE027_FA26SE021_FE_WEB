import type { MfaChallenge, TokenPairDto } from '@/core/auth';

/** IAM `RegisterRequest` (`POST /api/auth/register`). IAM rejects unknown JSON members. */
export interface RegisterRequestDto {
  email: string;
  password: string;
  displayName: string;
  phone: string | null;
}

/** IAM `RegisteredAccount` (201). */
export interface RegisteredAccountDto {
  accountId: string;
  email: string;
  displayName: string;
  status: string;
  onboardingRole?: 'BUSINESS_OWNER';
}

/** IAM `LoginDevice`: descriptive browser metadata, never authorization evidence. */
export interface LoginDeviceDto {
  identifier: string;
  name: string;
  platform: string;
  browser: string;
}

/** IAM `LoginRequest`. */
export interface LoginRequestDto {
  email: string;
  password: string;
  device?: LoginDeviceDto;
}

/** IAM `MfaChallengeResult` returned by login (200) instead of a token pair. */
export interface MfaChallengeResultDto {
  authenticationStatus: 'MFA_REQUIRED' | 'MFA_ENROLLMENT_REQUIRED' | 'PASSWORD_CHANGE_REQUIRED';
  mfaChallengeToken: string;
  challengeExpiresAt: string;
  availableMethods: string[];
}

/** IAM `MfaSetupResult` (`POST /api/auth/mfa/enroll/totp/setup`). Contains the TOTP seed. */
export interface MfaSetupResultDto {
  factorId: string;
  manualKey: string;
  otpauthUri: string;
  issuer: string;
  accountName: string;
  digits: number;
  period: number;
}

/** IAM `MfaEnrollmentResult` (`POST /api/auth/mfa/enroll/totp/confirm`). */
export interface MfaEnrollmentResultDto {
  tokens: TokenPairDto;
  recoveryCodes: string[];
}

export type LoginOutcome =
  { kind: 'session'; pair: TokenPairDto } | { kind: 'challenge'; challenge: MfaChallenge };
