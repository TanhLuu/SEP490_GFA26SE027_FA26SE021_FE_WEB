import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { StaffPage } from '@/features/accessControl/pages/StaffPage';
import { RolesTable } from '@/features/accessControl/components/RolesTable';
import {
  listRoles,
  roleApi,
  staffApi,
  type Assignment,
  type Role,
} from '@/features/accessControl/api/governanceApi';

const role = (roleId: string, name: string, activeHolders = 0): Role => ({
  roleId,
  code: roleId.toUpperCase(),
  name,
  description: null,
  roleType: 'CUSTOM',
  ownerScopeType: 'TENANT',
  ownerScopeId: 'tenant-a',
  status: 'ACTIVE',
  version: 1,
  activeHolders,
});
const care = role('care', 'Chăm sóc hội viên', 1);
const events = role('events', 'Nhân sự sự kiện');
const staff = (awaitingFirstPassword: boolean): Assignment => ({
  accountName: 'Lan',
  roleName: care.name,
  roleType: 'CUSTOM',
  assignmentId: 'as-lan',
  accountId: 'acc-lan',
  roleId: care.roleId,
  targetScopeType: 'TENANT',
  targetScopeId: 'tenant-a',
  status: 'ACTIVE',
  effectiveFrom: '2026-12-01T00:00:00Z',
  expiresAt: null,
  revokedAt: null,
  revokedByAccountId: null,
  revokeReason: null,
  grantSourceType: 'MANUAL',
  version: 4,
  awaitingFirstPassword,
  canUpdateStaffEmail: awaitingFirstPassword,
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
    roleApi: { ...actual.roleApi, get: vi.fn(), permissions: vi.fn() },
    staffApi: { ...actual.staffApi, list: vi.fn(), changeRole: vi.fn(), updateEmail: vi.fn() },
  };
});

beforeEach(() => {
  vi.mocked(listRoles).mockResolvedValue({ items: [care, events], total: 2 } as Awaited<
    ReturnType<typeof listRoles>
  >);
});

function mountStaff(awaitingFirstPassword: boolean) {
  vi.mocked(staffApi.list).mockResolvedValue({
    items: [staff(awaitingFirstPassword)],
    total: 1,
  } as Awaited<ReturnType<typeof staffApi.list>>);
  render(
    <MemoryRouter>
      <StaffPage />
    </MemoryRouter>,
  );
}

test('WEB-STAFF-01 changing a role sends one request and only offers the other roles', async () => {
  vi.mocked(staffApi.changeRole).mockResolvedValue({ ...staff(false), roleId: events.roleId });
  mountStaff(false);
  await userEvent.click(await screen.findByRole('button', { name: 'Thao tác với Lan' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Đổi vai trò' }));
  const dialog = await screen.findByRole('dialog', { name: 'Đổi vai trò' });
  const select = within(dialog).getByRole('combobox', { name: /Vai trò/ });
  expect(within(select).queryByRole('option', { name: care.name })).not.toBeInTheDocument();
  await userEvent.selectOptions(select, events.roleId);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Đổi vai trò' }));

  await waitFor(() =>
    expect(staffApi.changeRole).toHaveBeenCalledWith(
      'acc-lan',
      'as-lan',
      events.roleId,
      4,
      { type: 'TENANT', id: 'tenant-a' },
      expect.anything(),
    ),
  );
  expect(
    await screen.findByText(/Đã đổi vai trò của Lan sang Nhân sự sự kiện/),
  ).toBeInTheDocument();
});

test('WEB-STAFF-02 the e-mail can be corrected only before the first password change', async () => {
  vi.mocked(staffApi.updateEmail).mockResolvedValue({
    accountId: 'acc-lan',
    assignmentId: 'as-lan',
    emailSent: true,
  });
  mountStaff(true);
  await userEvent.click(await screen.findByRole('button', { name: 'Thao tác với Lan' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sửa email' }));
  const dialog = await screen.findByRole('dialog', { name: 'Sửa email' });
  expect(within(dialog).getByText(/chưa hoàn tất việc đổi mật khẩu lần đầu/)).toBeInTheDocument();
  await userEvent.type(
    within(dialog).getByRole('textbox', { name: /Email mới/ }),
    'lan@hiephoi.vn',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu và gửi mật khẩu tạm' }));

  await waitFor(() =>
    expect(staffApi.updateEmail).toHaveBeenCalledWith(
      'acc-lan',
      'lan@hiephoi.vn',
      { type: 'TENANT', id: 'tenant-a' },
      expect.anything(),
    ),
  );
});

test('WEB-STAFF-03 no e-mail correction once the Staff member has signed in', async () => {
  mountStaff(false);
  await userEvent.click(await screen.findByRole('button', { name: 'Thao tác với Lan' }));
  expect(screen.queryByRole('menuitem', { name: 'Sửa email' })).not.toBeInTheDocument();
});

test('WEB-STAFF-04 a role still held by Staff shows its holders and cannot be stopped', async () => {
  vi.mocked(roleApi.get).mockResolvedValue(care);
  vi.mocked(roleApi.permissions).mockResolvedValue([]);
  render(
    <MemoryRouter>
      <RolesTable
        scope={{ type: 'TENANT', id: 'tenant-a' }}
        page={1}
        size={20}
        onPage={vi.fn()}
        onSize={vi.fn()}
        canCreate
      />
    </MemoryRouter>,
  );
  const row = (await screen.findByRole('button', { name: care.name })).closest('tr');
  expect(within(row as HTMLElement).getByText('1')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: care.name }));
  const detail = await screen.findByRole('dialog', { name: care.name });
  await userEvent.click(within(detail).getByRole('button', { name: 'Ngừng sử dụng vai trò' }));
  const confirm = await screen.findByRole('dialog', { name: 'Ngừng sử dụng vai trò' });
  expect(within(confirm).getByText(/đổi vai trò cho 1 nhân sự đang giữ/)).toBeInTheDocument();
  const buttons = within(confirm).getAllByRole('button', { name: 'Ngừng sử dụng vai trò' });
  expect(buttons[buttons.length - 1]).toBeDisabled();
});
