import type { AccountProfileDto, EffectivePermissionsDto, TokenPairDto } from '@/core/auth';

// Shapes mirror IAM response DTOs. Values are synthetic test data, never real credentials.

let sequence = 0;

export function tokenPair(overrides: Partial<TokenPairDto> = {}): TokenPairDto {
  sequence += 1;
  const now = Date.now();
  return {
    accessToken: `test-access-${sequence}`,
    refreshToken: `test-refresh-${sequence}`,
    tokenType: 'Bearer',
    accessTokenExpiresAt: new Date(now + 15 * 60_000).toISOString(),
    refreshTokenExpiresAt: new Date(now + 24 * 60 * 60_000).toISOString(),
    sessionId: '7f1c9a52-0000-4000-8000-000000000001',
    ...overrides,
  };
}

export function accountProfile(overrides: Partial<AccountProfileDto> = {}): AccountProfileDto {
  return {
    accountId: '3d2b1c0a-0000-4000-8000-000000000002',
    email: 'owner@example.com',
    displayName: 'Nguyễn Văn An',
    phone: null,
    status: 'ACTIVE',
    emailVerifiedAt: '2026-10-01T08:00:00Z',
    createdAt: '2026-09-30T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
    onboardingRole: null,
    ...overrides,
  };
}

export function platformPermissions(roles: string[] = []): EffectivePermissionsDto {
  return {
    scopeType: 'PLATFORM',
    scopeId: null,
    roles: roles.map((code) => ({ code, type: 'SYSTEM' })),
    permissions: [],
    mfaVerified: roles.length > 0,
  };
}

export function problem(status: number, code: string) {
  return {
    status,
    body: { title: 'The request could not be completed.', status, code, traceId: 'test-trace' },
  };
}
