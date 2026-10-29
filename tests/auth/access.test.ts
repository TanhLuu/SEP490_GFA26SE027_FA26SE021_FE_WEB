import { expect, test } from 'vitest';
import {
  accessContextFromEffectivePermissions as resolve,
  accessContextWithOnboarding,
} from '@/core/auth/accessContext';
import type { EffectivePermissionsDto } from '@/core/auth/types';

function dto(
  code: string,
  scopeType: EffectivePermissionsDto['scopeType'],
  type = 'SYSTEM',
): EffectivePermissionsDto {
  return {
    scopeType,
    scopeId: scopeType === 'PLATFORM' ? null : 'scope-a',
    roles: [{ code, type }],
    permissions: ['COMMUNITY_CONTENT_READ'],
    mfaVerified: true,
  };
}
test('WEB-ACCESS-001 [N] SA resolves only at PLATFORM scope', () => {
  expect(resolve(dto('SUPER_ADMIN', 'PLATFORM'))).toMatchObject({
    status: 'resolved',
    role: 'SUPER_ADMIN',
  });
});
test('WEB-ACCESS-002 [A] SA role at a tenant does not grant platform access', () => {
  expect(resolve(dto('SUPER_ADMIN', 'TENANT'))).toEqual({ status: 'unresolved' });
});
test('WEB-ACCESS-003 [N] AA resolves at the IAM tenant', () => {
  expect(resolve(dto('ASSOCIATION_ADMIN', 'TENANT'))).toMatchObject({
    role: 'ASSOCIATION_ADMIN',
    scopeId: 'scope-a',
  });
});
test('WEB-ACCESS-004 [N] tenant custom staff uses effective permissions', () => {
  expect(resolve(dto('TENANT_EDITOR', 'TENANT', 'CUSTOM'))).toMatchObject({
    role: 'CUSTOM',
    permissions: ['COMMUNITY_CONTENT_READ'],
  });
});
test('WEB-ACCESS-005 [A] custom role named SUPER_ADMIN cannot impersonate SA', () => {
  expect(resolve(dto('SUPER_ADMIN', 'PLATFORM', 'CUSTOM'))).toEqual({ status: 'unresolved' });
});
test('WEB-ACCESS-006 [A] onboarding identity never supplies operational scope', () => {
  expect(
    accessContextWithOnboarding({ status: 'unresolved' }, { onboardingRole: 'BUSINESS_OWNER' }),
  ).toEqual({ status: 'onboarding', role: 'BUSINESS_OWNER' });
});
