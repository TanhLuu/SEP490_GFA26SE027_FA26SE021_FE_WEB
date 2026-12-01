import { expect, test } from 'vitest';
import { accessContextFromEffectivePermissions } from '@/core/auth/accessContext';
import { accessRoleLabel } from '@/core/auth';

const tenant = '7a1f2c3d-0000-4000-8000-000000000001';

test('Staff see the name their association gave the role', () => {
  const context = accessContextFromEffectivePermissions({
    scopeType: 'TENANT',
    scopeId: tenant,
    roles: [{ code: 'DIEU_PHOI', type: 'CUSTOM', name: 'Điều phối sự kiện' }],
    permissions: ['COMMUNITY_EVENT_READ'],
    mfaVerified: true,
  });
  expect(accessRoleLabel(context)).toBe('Điều phối sự kiện');
});

test('System roles have fixed labels and an unnamed staff role falls back to a generic one', () => {
  expect(
    accessRoleLabel({
      status: 'resolved',
      role: 'ASSOCIATION_ADMIN',
      scopeType: 'TENANT',
      scopeId: tenant,
    }),
  ).toBe('Quản trị hiệp hội');
  expect(
    accessRoleLabel({
      status: 'resolved',
      role: 'CUSTOM',
      scopeType: 'TENANT',
      scopeId: tenant,
      permissions: [],
    }),
  ).toBe('Nhân sự hiệp hội');
  expect(accessRoleLabel({ status: 'unresolved' })).toBeNull();
});
