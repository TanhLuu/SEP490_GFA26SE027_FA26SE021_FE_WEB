import { createAuthSession, type TokenPairDto } from '@/core/auth';
import { vi } from 'vitest';
import type { HttpGateway } from './httpGateway';

export const profile = {
  accountId: 'account-a',
  email: 'owner@example.com',
  displayName: 'Integration Owner',
  phone: null,
  status: 'ACTIVE' as const,
  emailVerifiedAt: '2026-01-01T00:00:00Z',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

export function tokenPair(suffix = 'a'): TokenPairDto {
  return {
    accessToken: `access-${suffix}`,
    refreshToken: `refresh-${suffix}`,
    tokenType: 'Bearer',
    accessTokenExpiresAt: new Date(Date.now() + 600_000).toISOString(),
    refreshTokenExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    sessionId: 'session-a',
  };
}

export function session() {
  return createAuthSession();
}

/** Deterministic Web Locks queue for jsdom; the browser exercise uses native locks. */
export function installSessionLocks() {
  let tail = Promise.resolve();
  const request = vi.fn((_name: string, operation: () => Promise<unknown>) => {
    const job = tail.then(operation);
    tail = job.then(
      () => undefined,
      () => undefined,
    );
    return job;
  });
  vi.stubGlobal('navigator', { userAgent: navigator.userAgent, locks: { request } });
  return request;
}

// Gateway contracts: IAM profile, PLATFORM permissions, self-only tenant/company access.
export function accountReplies(gateway: HttpGateway, staff = false) {
  gateway.reply('GET', '/iam/api/accounts/me', profile);
  gateway.reply('GET', '/iam/api/accounts/me/permissions?scopeType=PLATFORM', {
    scopeType: 'PLATFORM',
    scopeId: null,
    roles: [],
    permissions: [],
    mfaVerified: false,
  });
  gateway.reply(
    'GET',
    '/iam/api/accounts/me/tenant-access',
    staff
      ? {
          scopeType: 'TENANT',
          scopeId: 'tenant-a',
          roles: [{ code: 'SUPPORT_STAFF', type: 'CUSTOM' }],
          permissions: ['TENANT_SUPPORT_READ'],
          mfaVerified: true,
        }
      : null,
    staff ? 200 : 204,
  );
  if (!staff)
    gateway.reply('GET', '/iam/api/accounts/me/company-access', {
      scopeType: 'COMPANY',
      scopeId: 'company-a',
      roles: [{ code: 'BUSINESS_OWNER', type: 'SYSTEM' }],
      permissions: [],
      mfaVerified: false,
    });
}
