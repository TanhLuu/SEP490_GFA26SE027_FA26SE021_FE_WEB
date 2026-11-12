import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, test, vi } from 'vitest';
import { TenantStaffPanel } from '@/features/accessControl';

const mocks = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@/features/accessControl/api/governanceApi', async (original) => {
  const actual = await original<typeof import('@/features/accessControl/api/governanceApi')>();
  return { ...actual, staffApi: { ...actual.staffApi, list: mocks.list } };
});

const assignment = (overrides: Record<string, unknown>) => ({
  assignmentId: 'assignment-a',
  accountId: 'account-a',
  accountName: 'Nguyễn An',
  roleId: 'role-aa',
  roleName: 'Quản trị hiệp hội',
  targetScopeType: 'TENANT',
  targetScopeId: 'tenant-a',
  status: 'ACTIVE',
  effectiveFrom: '2026-10-18T06:00:00Z',
  expiresAt: null,
  revokedAt: null,
  revokedByAccountId: null,
  revokeReason: null,
  grantSourceType: 'MANUAL',
  version: 1,
  ...overrides,
});

test('WEB-PLATFORM-020 [N] Super Admin sees the association administrators and custom-role staff and opens an account', async () => {
  mocks.list.mockResolvedValue({
    items: [
      assignment({}),
      assignment({
        assignmentId: 'assignment-b',
        accountId: 'account-b',
        accountName: 'Trần Bình',
        roleName: 'Kế toán',
      }),
    ],
    pageNumber: 1,
    pageSize: 50,
    total: 2,
  });
  render(
    <MemoryRouter initialEntries={['/admin/tenants/tenant-a']}>
      <Routes>
        <Route path="/admin/tenants/:tenantId" element={<TenantStaffPanel tenantId="tenant-a" />} />
        <Route path="/admin/accounts/:id" element={<p>Trang tài khoản</p>} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('Kế toán')).toBeTruthy();
  expect(screen.getByText('Quản trị hiệp hội')).toBeTruthy();
  expect(mocks.list).toHaveBeenCalledWith(
    { type: 'TENANT', id: 'tenant-a' },
    { status: 'ACTIVE', page: 1, pageSize: 50 },
    expect.anything(),
  );

  await userEvent.click(screen.getByText('Trần Bình'));
  expect(await screen.findByText('Trang tài khoản')).toBeTruthy();
});
