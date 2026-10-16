import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import type { Assignment, Role } from '@/features/accessControl/api/governanceApi';

const tenant = '11111111-1111-4111-8111-111111111111';
const roleId = '22222222-2222-4222-8222-222222222222';
const accountId = '33333333-3333-4333-8333-333333333333';
const role: Role = {
  roleId,
  code: 'EVENT_STAFF',
  name: 'Nhân sự sự kiện',
  description: null,
  roleType: 'CUSTOM',
  ownerScopeType: 'TENANT',
  ownerScopeId: tenant,
  status: 'ACTIVE',
  version: 1,
};
const assignment: Assignment = {
  assignmentId: '44444444-4444-4444-8444-444444444444',
  accountId,
  accountName: 'Nguyễn An',
  roleId,
  roleName: role.name,
  targetScopeType: 'TENANT',
  targetScopeId: tenant,
  status: 'ACTIVE',
  effectiveFrom: '2026-10-01T00:00:00Z',
  expiresAt: null,
  revokedAt: null,
  revokedByAccountId: null,
  revokeReason: null,
  grantSourceType: 'MANUAL',
  version: 0,
};
const authority = {
  scopeType: 'TENANT',
  scopeId: tenant,
  roles: [{ code: 'ASSOCIATION_ADMIN', type: 'SYSTEM' }],
  permissions: ['iam.role_assignments.read', 'iam.role_assignments.manage', 'iam.roles.read'],
};
function staffPage(
  handlers: Parameters<typeof installIamServer>[0] = {},
  path = '/association/access/staff',
) {
  const server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/permissions': () => ({ status: 200, body: authority }),
    'GET /iam/api/roles': () => ({
      status: 200,
      body: { items: [role], total: 1, page: 1, pageSize: 100 },
    }),
    ...handlers,
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return {
    ...renderApp(path, {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'ASSOCIATION_ADMIN',
        scopeType: 'TENANT',
        scopeId: tenant,
      },
    }),
    server,
  };
}

it('AA adds a staff member with a role; IAM emails the temporary password', async () => {
  let created = false;
  const { user, server } = staffPage({
    'GET /iam/api/staff-accounts': () => ({
      status: 200,
      body: { items: created ? [assignment] : [], total: created ? 1 : 0, page: 1, pageSize: 20 },
    }),
    'POST /iam/api/staff-accounts': () => {
      created = true;
      return {
        status: 201,
        body: { accountId, assignmentId: assignment.assignmentId, emailSent: true },
      };
    },
  });
  expect(await screen.findByText('Chưa có nhân sự nào.')).toBeInTheDocument();
  const open = screen.getByRole('button', { name: 'Thêm nhân sự' });
  await waitFor(() => expect(open).toBeEnabled());
  await user.click(open);
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText(/Họ tên/), 'Nguyễn An');
  await user.type(within(dialog).getByLabelText(/Email/), 'an@example.test');
  await user.selectOptions(within(dialog).getByLabelText(/Vai trò/), roleId);
  await user.click(within(dialog).getByRole('button', { name: 'Tạo tài khoản' }));
  expect(
    await screen.findByText(/Đã tạo tài khoản cho Nguyễn An và gửi mật khẩu tạm/),
  ).toBeInTheDocument();
  expect(await screen.findByText('Nguyễn An')).toBeInTheDocument();
  expect(server.callsTo('POST /iam/api/staff-accounts')[0]?.body).toEqual({
    displayName: 'Nguyễn An',
    email: 'an@example.test',
    phone: null,
    roleId,
    targetScopeType: 'TENANT',
    targetScopeId: tenant,
  });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('shows the IAM reason when the email already has an account and keeps the form', async () => {
  const { user } = staffPage({
    'GET /iam/api/staff-accounts': () => ({
      status: 200,
      body: { items: [], total: 0, page: 1, pageSize: 20 },
    }),
    'POST /iam/api/staff-accounts': () => ({
      status: 409,
      body: { code: 'EMAIL_ALREADY_REGISTERED' },
    }),
  });
  const open = await screen.findByRole('button', { name: 'Thêm nhân sự' });
  await waitFor(() => expect(open).toBeEnabled());
  await user.click(open);
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText(/Họ tên/), 'Trần Bình');
  await user.type(within(dialog).getByLabelText(/Email/), 'owner@example.test');
  await user.selectOptions(within(dialog).getByLabelText(/Vai trò/), roleId);
  await user.click(within(dialog).getByRole('button', { name: 'Tạo tài khoản' }));
  expect(
    await within(dialog).findByText(/Email này đã có tài khoản BizConnect/),
  ).toBeInTheDocument();
  expect(within(dialog).getByLabelText(/Họ tên/)).toHaveValue('Trần Bình');
});

it('reissues a temporary password for staff who have not set their own yet', async () => {
  const { user, server } = staffPage({
    'GET /iam/api/staff-accounts': () => ({
      status: 200,
      body: { items: [assignment], total: 1, page: 1, pageSize: 20 },
    }),
    [`POST /iam/api/staff-accounts/${accountId}/temporary-password`]: () => ({
      status: 200,
      body: { accountId, assignmentId: assignment.assignmentId, emailSent: true },
    }),
  });
  await user.click(await screen.findByRole('button', { name: 'Gửi lại mật khẩu tạm' }));
  expect(await screen.findByText(/Đã gửi mật khẩu tạm mới cho Nguyễn An/)).toBeInTheDocument();
  expect(
    server.callsTo(`POST /iam/api/staff-accounts/${accountId}/temporary-password`)[0]?.body,
  ).toEqual({
    targetScopeType: 'TENANT',
    targetScopeId: tenant,
  });
});

it('opens a Staff member to show account, sign-in state, permissions and role history', async () => {
  const { user, server } = staffPage({
    'GET /iam/api/staff-accounts': () => ({
      status: 200,
      body: { items: [assignment], total: 1, page: 1, pageSize: 20 },
    }),
    [`GET /iam/api/staff-accounts/${accountId}`]: () => ({
      status: 200,
      body: {
        accountId,
        displayName: 'Nguyễn An',
        email: 'an@example.test',
        phone: '0900000000',
        accountStatus: 'ACTIVE',
        createdAt: '2026-10-01T00:00:00Z',
        createdByName: 'Quản trị Hòa Bình',
        awaitingFirstPassword: true,
        lastSignInAt: null,
        assignments: [assignment],
        permissions: [
          {
            code: 'COMMUNITY_EVENT_MANAGE',
            name: 'Quản lý sự kiện',
            description: 'Tạo, sửa, công bố và hủy sự kiện.',
            serviceName: 'CommunityEvent',
            isCustomAssignable: true,
            allowedScopes: ['TENANT'],
            status: 'ACTIVE',
          },
        ],
      },
    }),
  });
  await user.click(await screen.findByRole('button', { name: 'Chi tiết' }));
  const dialog = screen.getByRole('dialog');
  expect(await within(dialog).findByText('an@example.test')).toBeInTheDocument();
  expect(within(dialog).getByText('Đang dùng mật khẩu tạm, chưa đổi')).toBeInTheDocument();
  expect(within(dialog).getByText('Chưa đăng nhập')).toBeInTheDocument();
  expect(within(dialog).getByText('Quản lý sự kiện')).toBeInTheDocument();
  expect(within(dialog).getByText('Quản trị Hòa Bình')).toBeInTheDocument();
  expect(within(dialog).getByRole('list', { name: 'Lịch sử vai trò' })).toHaveTextContent(
    'Nhân sự sự kiện · Đang giữ vai trò',
  );
  expect(server.callsTo(`GET /iam/api/staff-accounts/${accountId}`)).toHaveLength(1);
});

it('keeps revoked Staff listed with a notice and gives them a role again', async () => {
  let current: Assignment = assignment;
  const { user, server } = staffPage({
    'GET /iam/api/staff-accounts': () => ({
      status: 200,
      body: { items: [current], total: 1, page: 1, pageSize: 20 },
    }),
    [`POST /iam/api/role-assignments/${assignment.assignmentId}/revoke`]: () => {
      current = { ...assignment, status: 'REVOKED', revokedAt: '2026-10-15T00:00:00Z', version: 1 };
      return { status: 200, body: current };
    },
    [`POST /iam/api/staff-accounts/${accountId}/reinstate`]: () => {
      current = { ...assignment, assignmentId: '55555555-5555-4555-8555-555555555555' };
      return { status: 200, body: current };
    },
  });
  const revoke = await screen.findByRole('button', { name: 'Thu hồi quyền' });
  await waitFor(() => expect(revoke).toBeEnabled());
  await user.click(revoke);
  const confirm = screen.getByRole('dialog');
  await user.type(within(confirm).getByRole('textbox'), 'Nghỉ việc');
  await user.click(within(confirm).getByRole('button', { name: 'Thu hồi quyền' }));
  expect(await screen.findByText(/Đã thu hồi quyền của Nguyễn An/)).toBeInTheDocument();
  expect(screen.getByText('Nguyễn An').closest('li')).toHaveTextContent('Đã thu hồi');

  await user.click(screen.getByRole('button', { name: 'Cấp lại quyền' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByLabelText(/Vai trò/)).toHaveValue(roleId);
  await user.click(within(dialog).getByRole('button', { name: 'Cấp lại quyền' }));
  expect(await screen.findByText('Đã cấp lại quyền cho Nguyễn An.')).toBeInTheDocument();
  expect(server.callsTo(`POST /iam/api/staff-accounts/${accountId}/reinstate`)[0]?.body).toEqual({
    roleId,
    targetScopeType: 'TENANT',
    targetScopeId: tenant,
  });
  await waitFor(() =>
    expect(screen.getByText('Nguyễn An').closest('li')).toHaveTextContent('Đang hoạt động'),
  );
});
