import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import type { Permission, Role } from '@/features/accessControl/api/governanceApi';

const tenant = '11111111-1111-4111-8111-111111111111';
const id = '22222222-2222-4222-8222-222222222222';
const permission: Permission = {
  code: 'COMMUNITY_EVENT_READ',
  name: 'Đọc sự kiện',
  description: null,
  serviceName: 'Community',
  isCustomAssignable: true,
  allowedScopes: ['TENANT'],
  status: 'ACTIVE',
};
const role: Role = {
  roleId: id,
  code: 'EVENT_STAFF',
  name: 'Nhân sự sự kiện',
  description: null,
  roleType: 'CUSTOM',
  ownerScopeType: 'TENANT',
  ownerScopeId: tenant,
  status: 'ACTIVE',
  version: 4,
};
const authority = {
  scopeType: 'TENANT',
  scopeId: tenant,
  roles: [{ code: 'ASSOCIATION_ADMIN', type: 'SYSTEM' }],
  permissions: [
    'iam.roles.read',
    'iam.roles.manage',
    'iam.role_permissions.manage',
    'iam.permissions.read',
    permission.code,
  ],
};
function association(path: string, handlers: Parameters<typeof installIamServer>[0] = {}) {
  const server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/permissions': () => ({ status: 200, body: authority }),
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
async function confirm(user: ReturnType<typeof association>['user'], name: string) {
  const trigger = await screen.findByRole('button', { name });
  await waitFor(() => expect(trigger).toBeEnabled());
  await user.click(trigger);
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
}
it('AA creates a role with its permissions in a popup and follows its association detail link', async () => {
  let created = false;
  const { user, server } = association('/association/access/roles', {
    'GET /iam/api/roles': () => ({
      status: 200,
      body: { items: created ? [role] : [], total: created ? 1 : 0, page: 1, pageSize: 20 },
    }),
    'POST /iam/api/roles': () => {
      created = true;
      return { status: 201, body: role };
    },
    [`GET /iam/api/roles/${id}`]: () => ({ status: 200, body: role }),
    [`GET /iam/api/roles/${id}/permissions`]: () => ({ status: 200, body: [] }),
    'GET /iam/api/permissions': () => ({ status: 200, body: [permission] }),
    [`PUT /iam/api/roles/${id}/permissions`]: () => ({ status: 200, body: role }),
  });
  const open = await screen.findByRole('button', { name: 'Tạo vai trò' });
  await waitFor(() => expect(open).toBeEnabled());
  await user.click(open);
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText(/Tên vai trò/), role.name);
  // IAM derives the role code from the name; the administrator never types it.
  expect(within(dialog).queryByLabelText(/Mã vai trò/)).not.toBeInTheDocument();
  await user.click(await within(dialog).findByRole('checkbox', { name: /Đọc sự kiện/ }));
  await user.click(within(dialog).getByRole('button', { name: 'Tạo vai trò' }));
  expect(await screen.findByRole('link', { name: role.name })).toHaveAttribute(
    'href',
    `/association/access/roles/${id}`,
  );
  expect(server.callsTo('POST /iam/api/roles')[0]?.body).toEqual({
    name: role.name,
    description: null,
    ownerScopeType: 'TENANT',
    ownerScopeId: tenant,
  });
  expect(server.callsTo(`PUT /iam/api/roles/${id}/permissions`)[0]?.body).toEqual({
    permissionCodes: [permission.code],
    version: role.version,
  });
  const reloads = screen.getAllByRole('button', { name: /^Tải lại/ });
  expect(reloads).toHaveLength(1);
  const roleReads = server.callsTo('GET /iam/api/roles').length;
  const authorityReads = server.callsTo('GET /iam/api/accounts/me/permissions').length;
  await user.click(screen.getByRole('button', { name: /^Tải lại/ }));
  await waitFor(() =>
    expect(server.callsTo('GET /iam/api/roles').length).toBeGreaterThan(roleReads),
  );
  expect(server.callsTo('GET /iam/api/accounts/me/permissions').length).toBeGreaterThan(
    authorityReads,
  );
  expect(screen.getAllByRole('button', { name: /^Tải lại/ })).toHaveLength(1);
  await user.click(screen.getByRole('link', { name: role.name }));
  expect(await screen.findByText('Sửa thông tin vai trò')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Danh sách vai trò' })).toHaveAttribute(
    'href',
    '/association/access/roles',
  );
});
it('AA edits metadata, status and permissions through the existing versioned IAM contracts', async () => {
  let current = { ...role };
  let assigned: Permission[] = [];
  const { user, server } = association(`/association/access/roles/${id}`, {
    [`GET /iam/api/roles/${id}`]: () => ({ status: 200, body: current }),
    [`GET /iam/api/roles/${id}/permissions`]: () => ({ status: 200, body: assigned }),
    'GET /iam/api/permissions': () => ({ status: 200, body: [permission] }),
    [`PATCH /iam/api/roles/${id}`]: () => {
      current = { ...current, name: 'Nhân sự mới', version: 5 };
      return { status: 200, body: current };
    },
    [`POST /iam/api/roles/${id}/deactivate`]: () => {
      current = { ...current, status: 'INACTIVE', version: 6 };
      return { status: 200, body: current };
    },
    [`POST /iam/api/roles/${id}/activate`]: () => {
      current = { ...current, status: 'ACTIVE', version: 7 };
      return { status: 200, body: current };
    },
    [`PUT /iam/api/roles/${id}/permissions`]: () => {
      assigned = [permission];
      current = { ...current, version: 8 };
      return { status: 200, body: assigned };
    },
  });
  const name = await screen.findByLabelText(/Tên vai trò/);
  await user.clear(name);
  await user.type(name, 'Nhân sự mới');
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() => expect(screen.getByLabelText(/Tên vai trò/)).toHaveValue('Nhân sự mới'));
  await confirm(user, 'Ngừng sử dụng vai trò');
  await screen.findByRole('button', { name: 'Sử dụng lại vai trò' });
  await confirm(user, 'Sử dụng lại vai trò');
  await screen.findByRole('button', { name: 'Ngừng sử dụng vai trò' });
  await user.click(screen.getByRole('checkbox', { name: /Đọc sự kiện/ }));
  await confirm(user, 'Lưu bộ quyền');
  await waitFor(() =>
    expect(server.callsTo(`PUT /iam/api/roles/${id}/permissions`)).toHaveLength(1),
  );
  expect(server.callsTo(`PATCH /iam/api/roles/${id}`)[0]?.body).toEqual({
    name: 'Nhân sự mới',
    description: null,
    version: 4,
  });
  expect(server.callsTo(`POST /iam/api/roles/${id}/deactivate`)[0]?.body).toEqual({ version: 5 });
  expect(server.callsTo(`POST /iam/api/roles/${id}/activate`)[0]?.body).toEqual({ version: 6 });
  expect(server.callsTo(`PUT /iam/api/roles/${id}/permissions`)[0]?.body).toEqual({
    permissionCodes: [permission.code],
    version: 7,
  });
});
it('does not expose an editor for another tenant even if a detail response is returned', async () => {
  const { server } = association(`/association/access/roles/${id}`, {
    [`GET /iam/api/roles/${id}`]: () => ({ status: 200, body: { ...role, ownerScopeId: id } }),
    [`GET /iam/api/roles/${id}/permissions`]: () => ({ status: 200, body: [] }),
  });
  expect(
    await screen.findByText('Vai trò không thuộc khu vực quản trị hiện tại.'),
  ).toBeInTheDocument();
  expect(screen.queryByText('Sửa thông tin vai trò')).not.toBeInTheDocument();
  expect(
    server.requests.filter((r) => r.method !== 'GET' && r.path.includes('/roles')),
  ).toHaveLength(0);
});
it('does not load the tenant role list when live IAM does not confirm AA authority', async () => {
  const { server } = association('/association/access/roles', {
    'GET /iam/api/accounts/me/permissions': () => ({
      status: 200,
      body: { ...authority, roles: [{ code: 'SUPER_ADMIN', type: 'SYSTEM' }] },
    }),
  });
  expect(
    await screen.findByText('IAM không xác nhận quyền quản trị tại phạm vi này.'),
  ).toBeInTheDocument();
  expect(server.callsTo('GET /iam/api/roles')).toHaveLength(0);
});
it('CUSTOM staff cannot open role definition management even with a declared IAM role permission', async () => {
  const server = installIamServer(signedInHandlers());
  const storage = createMemoryStore();
  persistedSession(storage);
  renderApp('/association/access/roles', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'CUSTOM',
      scopeType: 'TENANT',
      scopeId: tenant,
      permissions: ['iam.roles.manage', 'iam.roles.read'],
    },
  });
  expect(await screen.findByText('Bạn không có quyền truy cập trang này.')).toBeInTheDocument();
  expect(server.callsTo('GET /iam/api/roles')).toHaveLength(0);
});
