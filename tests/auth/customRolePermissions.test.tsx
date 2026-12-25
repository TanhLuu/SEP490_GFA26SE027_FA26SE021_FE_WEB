import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { CreateRoleDialog } from '@/features/accessControl/components/CreateRoleDialog';
import { EditRoleDialog } from '@/features/accessControl/components/EditRoleDialog';
import {
  customDelegable,
  permissionsFor,
  roleApi,
  type Permission,
  type Role,
} from '@/features/accessControl/api/governanceApi';

const reserved = [
  'iam.permissions.read',
  'iam.roles.read',
  'iam.roles.manage',
  'iam.role_permissions.manage',
  'iam.role_assignments.read',
  'iam.role_assignments.manage',
];
const permission = (code: string): Permission => ({
  code,
  name: code,
  description: null,
  serviceName: 'IAM',
  isCustomAssignable: true,
  allowedScopes: ['TENANT'],
  status: 'ACTIVE',
});
const content = permission('COMMUNITY_CONTENT_READ');
const events = permission('COMMUNITY_EVENT_READ');
const catalogue = [...reserved.map(permission), content, events];
const role: Role = {
  roleId: 'role-a',
  code: 'EDITOR',
  name: 'Biên tập',
  description: null,
  roleType: 'CUSTOM',
  ownerScopeType: 'TENANT',
  ownerScopeId: 'tenant-a',
  status: 'ACTIVE',
  version: 1,
};

vi.mock('@/features/accessControl/model/useScopedAuthority', () => ({
  useScopedAuthority: () => ({
    status: 'success',
    verified: true,
    error: null,
    reload: vi.fn(),
    data: {
      permissions: [...reserved, 'COMMUNITY_CONTENT_READ', 'COMMUNITY_EVENT_READ'],
    },
    allows: (code: string) => code === 'iam.role_permissions.manage',
  }),
}));
vi.mock('@/features/accessControl/api/governanceApi', async (original) => {
  const actual = await original<typeof import('@/features/accessControl/api/governanceApi')>();
  return {
    ...actual,
    permissionsFor: vi.fn(),
    roleApi: {
      ...actual.roleApi,
      get: vi.fn(),
      permissions: vi.fn(),
      create: vi.fn(),
      setPermissions: vi.fn(),
    },
  };
});

test.each(reserved)('The picker rejects %s even if an old API marks it assignable', (code) => {
  expect(customDelegable(permission(code), 'TENANT')).toBe(false);
});

test('The picker also excludes inactive, nonassignable and out-of-scope permissions', () => {
  expect(customDelegable(content, 'TENANT')).toBe(true);
  expect(customDelegable({ ...content, status: 'INACTIVE' }, 'TENANT')).toBe(false);
  expect(customDelegable({ ...content, isCustomAssignable: false }, 'TENANT')).toBe(false);
  expect(customDelegable({ ...content, allowedScopes: ['PLATFORM'] }, 'TENANT')).toBe(false);
});

test('Create role only offers business permissions from a legacy catalogue', async () => {
  vi.mocked(permissionsFor).mockResolvedValue(catalogue);
  vi.mocked(roleApi.create).mockResolvedValue(role);
  vi.mocked(roleApi.setPermissions).mockResolvedValue({ ...role, version: 2 });
  render(
    <CreateRoleDialog
      scope={{ type: 'TENANT', id: 'tenant-a' }}
      onClose={vi.fn()}
      onCreated={vi.fn()}
    />,
  );
  const dialog = await screen.findByRole('dialog');
  await userEvent.click(await within(dialog).findByRole('checkbox', { name: content.code }));
  expect(within(dialog).getAllByRole('checkbox')).toHaveLength(2);
  for (const code of reserved)
    expect(within(dialog).queryByRole('checkbox', { name: code })).not.toBeInTheDocument();
  await userEvent.type(within(dialog).getByRole('textbox', { name: /Tên vai trò/ }), 'Biên tập');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo vai trò' }));
  // The role and its permissions are created by one request.
  await waitFor(() =>
    expect(roleApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Biên tập', permissionCodes: [content.code] }),
      expect.anything(),
    ),
  );
  expect(roleApi.setPermissions).not.toHaveBeenCalled();
});

test('Edit role hides already assigned reserved grants and never resubmits them', async () => {
  vi.mocked(permissionsFor).mockResolvedValue(catalogue);
  vi.mocked(roleApi.get).mockResolvedValue(role);
  vi.mocked(roleApi.permissions).mockResolvedValue([...reserved.map(permission), content]);
  vi.mocked(roleApi.setPermissions).mockResolvedValue({ ...role, version: 2 });
  render(<EditRoleDialog role={role} onSaved={vi.fn()} onClose={vi.fn()} />);
  const dialog = await screen.findByRole('dialog');
  expect(await within(dialog).findByRole('checkbox', { name: content.code })).toBeChecked();
  expect(within(dialog).getAllByRole('checkbox')).toHaveLength(2);
  for (const code of reserved)
    expect(within(dialog).queryByRole('checkbox', { name: code })).not.toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('checkbox', { name: events.code }));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() =>
    expect(roleApi.setPermissions).toHaveBeenCalledWith(
      role.roleId,
      [content.code, events.code],
      1,
      expect.objectContaining({ replayOnUnauthorized: false }),
    ),
  );
});
