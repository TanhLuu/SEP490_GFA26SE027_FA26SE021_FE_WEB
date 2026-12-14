import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { CreateRoleDialog } from '@/features/accessControl/components/CreateRoleDialog';
import { RoleEditor } from '@/features/accessControl/components/RoleEditor';
import {
  customDelegable,
  permissionsFor,
  roleApi,
  type Permission,
  type Role,
} from '@/features/accessControl/api/governanceApi';
import { useManagedResource } from '@/shared/hooks/useManagedResource';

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
const catalogue = [...reserved.map(permission), content];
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
      permissions: [...reserved, 'COMMUNITY_CONTENT_READ'],
    },
    allows: (code: string) => code === 'iam.role_permissions.manage',
  }),
}));
vi.mock('@/features/accessControl/api/governanceApi', async (original) => {
  const actual = await original<typeof import('@/features/accessControl/api/governanceApi')>();
  return {
    ...actual,
    permissionsFor: vi.fn(),
    roleApi: { ...actual.roleApi, create: vi.fn(), setPermissions: vi.fn() },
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
      open
      scope={{ type: 'TENANT', id: 'tenant-a' }}
      onClose={vi.fn()}
      onCreated={vi.fn()}
    />,
  );
  const dialog = await screen.findByRole('dialog');
  await userEvent.click(await within(dialog).findByRole('checkbox', { name: content.code }));
  expect(within(dialog).getAllByRole('checkbox')).toHaveLength(1);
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
  vi.mocked(roleApi.setPermissions).mockResolvedValue({ ...role, version: 2 });
  function Editor() {
    const resource = useManagedResource(async () => ({ role, permissions: catalogue }));
    return resource.data ? (
      <RoleEditor
        role={role}
        actor="ASSOCIATION_ADMIN"
        assigned={catalogue}
        resource={resource}
        openOnMount
      />
    ) : null;
  }
  render(<Editor />);
  const dialog = await screen.findByRole('dialog');
  expect(await within(dialog).findByRole('checkbox', { name: content.code })).toBeChecked();
  expect(within(dialog).getAllByRole('checkbox')).toHaveLength(1);
  for (const code of reserved)
    expect(within(dialog).queryByRole('checkbox', { name: code })).not.toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() =>
    expect(roleApi.setPermissions).toHaveBeenCalledWith(
      role.roleId,
      [content.code],
      1,
      expect.objectContaining({ replayOnUnauthorized: false }),
    ),
  );
});
