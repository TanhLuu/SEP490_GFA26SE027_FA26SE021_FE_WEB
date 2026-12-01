import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import { StaffPage } from '@/features/accessControl/pages/StaffPage';
import {
  listRoles,
  staffApi,
  type Assignment,
  type Role,
} from '@/features/accessControl/api/governanceApi';

const role: Role = {
  roleId: 'role-a',
  code: 'CARE',
  name: 'Chăm sóc hội viên',
  description: null,
  roleType: 'CUSTOM',
  ownerScopeType: 'TENANT',
  ownerScopeId: 'tenant-a',
  status: 'ACTIVE',
  version: 1,
};
const assignment = (accountName: string, awaitingFirstPassword: boolean): Assignment => ({
  accountName,
  roleName: role.name,
  assignmentId: `as-${accountName}`,
  accountId: `acc-${accountName}`,
  roleId: role.roleId,
  targetScopeType: 'TENANT',
  targetScopeId: 'tenant-a',
  status: 'ACTIVE',
  effectiveFrom: '2026-11-16T00:00:00Z',
  expiresAt: null,
  revokedAt: null,
  revokedByAccountId: null,
  revokeReason: null,
  grantSourceType: 'MANUAL',
  version: 1,
  awaitingFirstPassword,
});

vi.mock('@/core/auth', async (original) => ({
  ...(await original<typeof import('@/core/auth')>()),
  useAuth: () => ({
    accessContext: {
      status: 'resolved',
      role: 'ASSOCIATION_ADMIN',
      scopeType: 'TENANT',
      scopeId: 'tenant-a',
    },
  }),
}));
vi.mock('@/features/accessControl/model/useScopedAuthority', () => ({
  useScopedAuthority: () => ({
    status: 'success',
    verified: true,
    error: null,
    reload: vi.fn(),
    data: { permissions: [] },
    allows: () => true,
  }),
}));
vi.mock('@/features/accessControl/api/governanceApi', async (original) => {
  const actual = await original<typeof import('@/features/accessControl/api/governanceApi')>();
  return {
    ...actual,
    listRoles: vi.fn(),
    staffApi: { ...actual.staffApi, list: vi.fn() },
  };
});

test('Only Staff who never activated their account are marked and can get a new temporary password', async () => {
  vi.mocked(listRoles).mockResolvedValue({ items: [role], total: 1 } as Awaited<
    ReturnType<typeof listRoles>
  >);
  vi.mocked(staffApi.list).mockResolvedValue({
    items: [assignment('Mới', true), assignment('Cũ', false)],
    total: 2,
  } as Awaited<ReturnType<typeof staffApi.list>>);
  render(
    <MemoryRouter>
      <StaffPage embedded />
    </MemoryRouter>,
  );

  const row = (cell: HTMLElement) => cell.closest('tr') ?? cell;
  const fresh = row(await screen.findByRole('button', { name: 'Mới' }));
  const active = row(screen.getByRole('button', { name: 'Cũ' }));
  expect(within(fresh).getByText('Chưa kích hoạt')).toBeInTheDocument();
  expect(within(active).queryByText('Chưa kích hoạt')).not.toBeInTheDocument();

  await userEvent.click(within(fresh).getByRole('button', { name: 'Thao tác với Mới' }));
  expect(screen.getByRole('menuitem', { name: 'Gửi lại mật khẩu tạm' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  await userEvent.click(within(active).getByRole('button', { name: 'Thao tác với Cũ' }));
  expect(screen.queryByRole('menuitem', { name: 'Gửi lại mật khẩu tạm' })).not.toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Thu hồi quyền' })).toBeInTheDocument();
});
