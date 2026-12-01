import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import { RolesTable } from '@/features/accessControl/components/RolesTable';
import {
  listRoles,
  permissionsFor,
  roleApi,
  type Permission,
  type Role,
} from '@/features/accessControl/api/governanceApi';

const role: Role = {
  roleId: 'role-a',
  code: 'SECRETARY',
  name: 'Thư ký biểu quyết',
  description: 'Chuẩn bị phiên biểu quyết.',
  roleType: 'CUSTOM',
  ownerScopeType: 'TENANT',
  ownerScopeId: 'tenant-a',
  status: 'ACTIVE',
  version: 3,
};
const voting: Permission = {
  code: 'COMMUNITY_VOTING_READ',
  name: 'Xem biểu quyết',
  description: null,
  serviceName: 'community',
  isCustomAssignable: true,
  allowedScopes: ['TENANT'],
  status: 'ACTIVE',
};

vi.mock('@/features/accessControl/model/useScopedAuthority', () => ({
  useScopedAuthority: () => ({
    status: 'success',
    verified: true,
    error: null,
    reload: vi.fn(),
    data: { permissions: ['COMMUNITY_VOTING_READ'] },
    allows: () => true,
  }),
}));
vi.mock('@/features/accessControl/api/governanceApi', async (original) => {
  const actual = await original<typeof import('@/features/accessControl/api/governanceApi')>();
  return {
    ...actual,
    listRoles: vi.fn(),
    permissionsFor: vi.fn(),
    roleApi: { ...actual.roleApi, get: vi.fn(), permissions: vi.fn() },
  };
});

test('An association role opens as a popup and editing shows no stray status button', async () => {
  vi.mocked(listRoles).mockResolvedValue({ items: [role], total: 1 } as Awaited<
    ReturnType<typeof listRoles>
  >);
  vi.mocked(roleApi.get).mockResolvedValue(role);
  vi.mocked(roleApi.permissions).mockResolvedValue([voting]);
  vi.mocked(permissionsFor).mockResolvedValue([voting]);
  render(
    <MemoryRouter>
      <RolesTable
        scope={{ type: 'TENANT', id: 'tenant-a' }}
        base="/association/access"
        page={1}
        size={20}
        onPage={vi.fn()}
        onSize={vi.fn()}
        canCreate
        onReload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Thư ký biểu quyết' }));
  const detail = await screen.findByRole('dialog', { name: 'Thư ký biểu quyết' });
  expect(await within(detail).findByText('Xem biểu quyết')).toBeInTheDocument();
  expect(within(detail).getByRole('button', { name: 'Ngừng sử dụng vai trò' })).toBeEnabled();

  await userEvent.click(within(detail).getByRole('button', { name: /Chỉnh sửa/ }));
  await screen.findByRole('dialog', { name: 'Chỉnh sửa vai trò' });
  expect(screen.queryByRole('button', { name: 'Ngừng sử dụng vai trò' })).not.toBeInTheDocument();
});
