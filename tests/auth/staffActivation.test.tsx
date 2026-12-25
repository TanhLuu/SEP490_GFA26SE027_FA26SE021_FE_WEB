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
  roleType: 'CUSTOM',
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
    staffApi: { ...actual.staffApi, list: vi.fn(), get: vi.fn() },
  };
});

test('Staff recovering MFA can receive a temporary password without changing the mailbox', async () => {
  vi.mocked(listRoles).mockResolvedValue({ items: [role], total: 1 } as Awaited<
    ReturnType<typeof listRoles>
  >);
  vi.mocked(staffApi.list).mockResolvedValue({
    items: [
      { ...assignment('Mới', true), canUpdateStaffEmail: true },
      assignment('Cũ', false),
      { ...assignment('Lan', true), canUpdateStaffEmail: false },
    ],
    total: 3,
  } as Awaited<ReturnType<typeof staffApi.list>>);
  render(
    <MemoryRouter>
      <StaffPage />
    </MemoryRouter>,
  );

  const row = (cell: HTMLElement) => cell.closest('tr') ?? cell;
  const fresh = row(await screen.findByRole('button', { name: 'Mới' }));
  const active = row(screen.getByRole('button', { name: 'Cũ' }));
  const recovering = row(screen.getByRole('button', { name: 'Lan' }));
  expect(within(recovering).getByText('Chờ đổi mật khẩu')).toBeInTheDocument();
  await userEvent.click(within(recovering).getByRole('button', { name: 'Thao tác với Lan' }));
  expect(screen.queryByRole('menuitem', { name: 'Sửa email' })).not.toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Gửi lại mật khẩu tạm' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(within(fresh).getByText('Chưa kích hoạt')).toBeInTheDocument();
  expect(within(active).queryByText('Chưa kích hoạt')).not.toBeInTheDocument();

  await userEvent.click(within(fresh).getByRole('button', { name: 'Thao tác với Mới' }));
  expect(screen.getByRole('menuitem', { name: 'Gửi lại mật khẩu tạm' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  await userEvent.click(within(active).getByRole('button', { name: 'Thao tác với Cũ' }));
  expect(screen.queryByRole('menuitem', { name: 'Gửi lại mật khẩu tạm' })).not.toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Thu hồi quyền' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('menuitem', { name: 'Đặt lại xác thực hai lớp' }));
  expect(await screen.findByText(/gọi điện xác minh danh tính/)).toBeInTheDocument();
});

test('Staff detail distinguishes MFA recovery from first activation', async () => {
  const lan = { ...assignment('Lan', true), canUpdateStaffEmail: false };
  vi.mocked(listRoles).mockResolvedValue({ items: [role], total: 1 } as Awaited<
    ReturnType<typeof listRoles>
  >);
  vi.mocked(staffApi.list).mockResolvedValue({ items: [lan], total: 1 } as Awaited<
    ReturnType<typeof staffApi.list>
  >);
  vi.mocked(staffApi.get).mockResolvedValue({
    accountId: lan.accountId,
    displayName: 'Lan',
    email: 'lan@example.com',
    phone: null,
    accountStatus: 'ACTIVE',
    createdAt: lan.effectiveFrom,
    createdByName: null,
    awaitingFirstPassword: true,
    lastSignInAt: null,
    assignments: [lan],
    permissions: [],
  });
  render(
    <MemoryRouter>
      <StaffPage />
    </MemoryRouter>,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Lan' }));
  const detail = within(await screen.findByRole('dialog'));
  expect(await detail.findByText('Chờ đổi mật khẩu')).toBeInTheDocument();
  expect(detail.queryByText('Chưa kích hoạt')).not.toBeInTheDocument();
});
