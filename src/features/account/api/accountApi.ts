import { apiRequest, iamPath } from '@/core/api';
import type { AccountProfileDto } from '@/core/auth';
import type {
  DeviceDto,
  MfaRecoveryDto,
  MfaSetupDto,
  MfaStatusDto,
  SessionDto,
  UpdateProfileRequestDto,
} from '../model/types';

const ME = '/api/accounts/me';
const MFA = '/api/accounts/me/mfa';

function authed<T>(path: `/api/${string}`, init: Parameters<typeof apiRequest>[1] = {}) {
  return apiRequest<T>(iamPath(path), { ...init, authenticated: true });
}

/**
 * IAM self-service endpoints for the signed-in account (via the API Gateway `/iam` family). They
 * depend only on the authenticated session, never on a Tenant/Company access context.
 */
export const accountApi = {
  updateProfile(body: UpdateProfileRequestDto, signal?: AbortSignal) {
    return authed<AccountProfileDto>(ME, { method: 'PATCH', body, signal });
  },

  /** 204. IAM rotates the security stamp and revokes every session, including this one. */
  changePassword(currentPassword: string, newPassword: string, signal?: AbortSignal) {
    return authed<undefined>(`${ME}/change-password`, {
      method: 'POST',
      body: { currentPassword, newPassword },
      signal,
    });
  },

  /** Array page (no total): request the next page while a full page comes back. */
  listSessions(page: number, pageSize: number, signal?: AbortSignal) {
    return authed<SessionDto[]>(`${ME}/sessions`, { query: { page, pageSize }, signal });
  },

  revokeSession(sessionId: string, signal?: AbortSignal) {
    return authed<undefined>(`${ME}/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      signal,
    });
  },

  listDevices(page: number, pageSize: number, signal?: AbortSignal) {
    return authed<DeviceDto[]>(`${ME}/devices`, { query: { page, pageSize }, signal });
  },

  /** Revoking a device ends every session that used it. */
  revokeDevice(deviceId: string, signal?: AbortSignal) {
    return authed<undefined>(`${ME}/devices/${encodeURIComponent(deviceId)}`, {
      method: 'DELETE',
      signal,
    });
  },

  // MFA endpoints share IAM's MFA rate limit (5 requests/minute per IP).

  getMfaStatus(signal?: AbortSignal) {
    return authed<MfaStatusDto>(MFA, { signal });
  },

  setupTotp(currentPassword: string, signal?: AbortSignal) {
    return authed<MfaSetupDto>(`${MFA}/totp/setup`, {
      method: 'POST',
      body: { currentPassword },
      signal,
    });
  },

  confirmTotp(factorId: string, code: string, signal?: AbortSignal) {
    return authed<MfaRecoveryDto>(`${MFA}/totp/confirm`, {
      method: 'POST',
      body: { factorId, code },
      signal,
    });
  },

  /** Replace the authenticator. Requires recent MFA (reverify) and the current password. */
  resetTotp(currentPassword: string, signal?: AbortSignal) {
    return authed<MfaSetupDto>(`${MFA}/totp/reset`, {
      method: 'POST',
      body: { currentPassword },
      signal,
    });
  },

  confirmTotpReset(factorId: string, code: string, signal?: AbortSignal) {
    return authed<MfaRecoveryDto>(`${MFA}/totp/reset/confirm`, {
      method: 'POST',
      body: { factorId, code },
      signal,
    });
  },

  /** Requires recent MFA. IAM also ends the account's other sessions. */
  regenerateRecoveryCodes(currentPassword: string, signal?: AbortSignal) {
    return authed<MfaRecoveryDto>(`${MFA}/recovery-codes/regenerate`, {
      method: 'POST',
      body: { currentPassword },
      signal,
    });
  },

  /** 204. Refreshes "recent MFA" for this session after MFA_REAUTHENTICATION_REQUIRED. */
  reverify(code: string, signal?: AbortSignal) {
    return authed<undefined>(`${MFA}/reverify`, { method: 'POST', body: { code }, signal });
  },

  /** 204. Requires recent MFA; refused when MFA is required by policy; revokes every session. */
  disableTotp(currentPassword: string, signal?: AbortSignal) {
    return authed<undefined>(`${MFA}/totp`, {
      method: 'DELETE',
      body: { currentPassword },
      signal,
    });
  },
};
