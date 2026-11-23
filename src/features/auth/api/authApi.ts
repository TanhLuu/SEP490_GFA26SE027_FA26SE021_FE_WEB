import { apiRequest, iamPath } from '@/core/api';
import type { TokenPairDto } from '@/core/auth';
import { AppError } from '@/core/errors';
import type {
  LoginOutcome,
  LoginRequestDto,
  MfaChallengeResultDto,
  MfaEnrollmentResultDto,
  MfaSetupResultDto,
  RegisteredAccountDto,
  RegisterRequestDto,
} from '../model/types';

function isChallenge(body: unknown): body is MfaChallengeResultDto {
  if (body === null || typeof body !== 'object') return false;
  const record = body as Record<string, unknown>;
  return (
    (record.authenticationStatus === 'MFA_REQUIRED' ||
      record.authenticationStatus === 'MFA_ENROLLMENT_REQUIRED' ||
      record.authenticationStatus === 'PASSWORD_CHANGE_REQUIRED') &&
    typeof record.mfaChallengeToken === 'string'
  );
}

function isTokenPair(body: unknown): body is TokenPairDto {
  if (body === null || typeof body !== 'object') return false;
  const record = body as Record<string, unknown>;
  return typeof record.accessToken === 'string' && typeof record.refreshToken === 'string';
}

/** Anonymous IAM account-lifecycle and authentication endpoints (via the API Gateway). */
export const authApi = {
  register(body: RegisterRequestDto, signal?: AbortSignal): Promise<RegisteredAccountDto> {
    return apiRequest(iamPath('/api/auth/register'), { method: 'POST', body, signal });
  },

  /** Activates the account with the 6-digit code from the verification email. */
  verifyEmail(email: string, code: string, signal?: AbortSignal): Promise<void> {
    return apiRequest(iamPath('/api/auth/verify-email'), {
      method: 'POST',
      body: { email, code },
      signal,
    });
  },

  /** Always 202 for any input: IAM does not reveal whether the account exists. */
  resendVerification(email: string, signal?: AbortSignal): Promise<void> {
    return apiRequest(iamPath('/api/auth/resend-verification'), {
      method: 'POST',
      body: { email },
      signal,
    });
  },

  /** Always 202 for any input: IAM does not reveal whether the account exists. */
  forgotPassword(email: string, signal?: AbortSignal): Promise<void> {
    return apiRequest(iamPath('/api/auth/forgot-password'), {
      method: 'POST',
      body: { email },
      signal,
    });
  },

  /** New password with the 6-digit code from the reset email. */
  resetPassword(
    email: string,
    code: string,
    newPassword: string,
    signal?: AbortSignal,
  ): Promise<void> {
    return apiRequest(iamPath('/api/auth/reset-password'), {
      method: 'POST',
      body: { email, code, newPassword },
      signal,
    });
  },

  /** Login answers 200 with either a token pair or an MFA challenge (never both). */
  async login(body: LoginRequestDto, signal?: AbortSignal): Promise<LoginOutcome> {
    const response = await apiRequest<unknown>(iamPath('/api/auth/login'), {
      method: 'POST',
      body,
      signal,
    });
    if (isChallenge(response)) {
      return {
        kind: 'challenge',
        challenge: {
          kind:
            response.authenticationStatus === 'PASSWORD_CHANGE_REQUIRED'
              ? 'password-change'
              : response.authenticationStatus === 'MFA_ENROLLMENT_REQUIRED'
                ? 'enroll'
                : 'verify',
          challengeToken: response.mfaChallengeToken,
          expiresAt: response.challengeExpiresAt,
          availableMethods: response.availableMethods,
        },
      };
    }
    if (isTokenPair(response)) return { kind: 'session', pair: response };
    throw new AppError({ category: 'unexpected' });
  },

  completeInitialPassword(
    challengeToken: string,
    newPassword: string,
    signal?: AbortSignal,
  ): Promise<void> {
    return apiRequest(iamPath('/api/auth/initial-password'), {
      method: 'POST',
      body: { challengeToken, newPassword },
      signal,
    });
  },

  verifyMfaCode(challengeToken: string, code: string, signal?: AbortSignal): Promise<TokenPairDto> {
    return apiRequest(iamPath('/api/auth/mfa/verify'), {
      method: 'POST',
      body: { challengeToken, code },
      signal,
    });
  },

  verifyRecoveryCode(
    challengeToken: string,
    recoveryCode: string,
    signal?: AbortSignal,
  ): Promise<TokenPairDto> {
    return apiRequest(iamPath('/api/auth/mfa/recovery'), {
      method: 'POST',
      body: { challengeToken, recoveryCode },
      signal,
    });
  },

  setupMfaEnrollment(challengeToken: string, signal?: AbortSignal): Promise<MfaSetupResultDto> {
    return apiRequest(iamPath('/api/auth/mfa/enroll/totp/setup'), {
      method: 'POST',
      body: { challengeToken },
      signal,
    });
  },

  confirmMfaEnrollment(
    challengeToken: string,
    factorId: string,
    code: string,
    signal?: AbortSignal,
  ): Promise<MfaEnrollmentResultDto> {
    return apiRequest(iamPath('/api/auth/mfa/enroll/totp/confirm'), {
      method: 'POST',
      body: { challengeToken, factorId, code },
      signal,
    });
  },
};
