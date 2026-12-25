import { useState } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { EditRoleDialog } from '@/features/accessControl/components/EditRoleDialog';
import {
  liveAuthority,
  permissionsFor,
  roleApi,
  type Role,
  type Permission,
} from '@/features/accessControl/api/governanceApi';

vi.mock('@/features/accessControl/api/governanceApi', async (original) => {
  const actual = await original<typeof import('@/features/accessControl/api/governanceApi')>();
  return {
    ...actual,
    liveAuthority: vi.fn(),
    permissionsFor: vi.fn(),
    roleApi: {
      ...actual.roleApi,
      get: vi.fn(),
      permissions: vi.fn(),
      update: vi.fn(),
      setPermissions: vi.fn(),
    },
  };
});

const content: Permission = {
  code: 'COMMUNITY_CONTENT_READ',
  name: 'Xem tin tức',
  description: 'Đọc tin tức của hiệp hội.',
  serviceName: 'CommunityEvent',
  isCustomAssignable: true,
  allowedScopes: ['TENANT'],
  status: 'ACTIVE',
};
const events: Permission = {
  ...content,
  code: 'COMMUNITY_EVENT_READ',
  name: 'Xem sự kiện',
  description: 'Đọc sự kiện của hiệp hội.',
};
const authority = {
  scopeType: 'TENANT' as const,
  scopeId: 'tenant-a',
  roles: [{ code: 'ASSOCIATION_ADMIN', type: 'SYSTEM' as const }],
  permissions: ['iam.roles.manage', 'iam.role_permissions.manage', content.code, events.code],
  mfaVerified: true,
};
let role: Role;
let assigned: Permission[];
const onClose = vi.fn();
const onSaved = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  role = {
    roleId: 'role-a',
    code: 'EDITOR',
    name: 'Biên tập viên',
    description: 'Soạn và đăng tin của hiệp hội.',
    roleType: 'CUSTOM',
    ownerScopeType: 'TENANT',
    ownerScopeId: 'tenant-a',
    status: 'ACTIVE',
    version: 1,
  };
  assigned = [content];
  vi.mocked(liveAuthority).mockResolvedValue(authority);
  vi.mocked(permissionsFor).mockResolvedValue([content, events]);
  vi.mocked(roleApi.get).mockImplementation(async () => role);
  vi.mocked(roleApi.permissions).mockImplementation(async () => assigned);
  vi.mocked(roleApi.update).mockImplementation(async (_, body) => {
    role = {
      ...role,
      name: String(body.name),
      description: body.description as string | null,
      version: Number(body.version) + 1,
    };
    return role;
  });
  vi.mocked(roleApi.setPermissions).mockImplementation(async (_, codes, version) => {
    assigned = [content, events].filter((permission) => codes.includes(permission.code));
    role = { ...role, version: version + 1 };
    return role;
  });
});

function Page() {
  const [open, setOpen] = useState(true);
  return open ? (
    <EditRoleDialog
      role={role}
      onSaved={onSaved}
      onClose={() => {
        onClose();
        setOpen(false);
      }}
    />
  ) : null;
}

async function editor() {
  render(<Page />);
  await screen.findByRole('textbox', { name: 'Tên vai trò' });
  const dialog = screen.getByRole('dialog', { name: 'Chỉnh sửa vai trò' });
  await within(dialog).findByRole('checkbox', { name: /Xem sự kiện/ });
  return dialog;
}

test('Late IAM authority keeps saving off until the permissions of the role are shown', async () => {
  let authorize!: (value: typeof authority) => void;
  vi.mocked(liveAuthority).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        authorize = resolve;
      }),
  );
  render(<Page />);
  await waitFor(() => expect(liveAuthority).toHaveBeenCalled());
  expect(await screen.findByRole('textbox', { name: 'Tên vai trò' })).toHaveValue(role.name);
  expect(screen.getByRole('textbox', { name: 'Mô tả' })).toHaveValue(role.description);
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeDisabled();
  await act(async () => {
    authorize(authority);
  });
  expect(await screen.findByRole('checkbox', { name: /Xem tin tức/ })).toBeChecked();
  expect(screen.getByText('Đọc tin tức của hiệp hội.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeEnabled();
});

test('Changing only permissions leaves role metadata untouched', async () => {
  const description = role.description;
  const dialog = await editor();
  await userEvent.click(within(dialog).getByRole('checkbox', { name: /Xem sự kiện/ }));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(roleApi.update).not.toHaveBeenCalled();
  expect(roleApi.setPermissions).toHaveBeenCalledWith(
    'role-a',
    [content.code, events.code],
    1,
    expect.objectContaining({ replayOnUnauthorized: false }),
  );
  expect(role.description).toBe(description);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('Metadata and permissions save in sequence without reloading or closing between them', async () => {
  let finish!: (value: Role) => void;
  vi.mocked(roleApi.setPermissions).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const dialog = await editor();
  const name = within(dialog).getByRole('textbox', { name: 'Tên vai trò' });
  await userEvent.clear(name);
  await userEvent.type(name, 'Ban truyền thông');
  await userEvent.click(within(dialog).getByRole('checkbox', { name: /Xem sự kiện/ }));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() =>
    expect(roleApi.setPermissions).toHaveBeenCalledWith(
      'role-a',
      [content.code, events.code],
      2,
      expect.anything(),
    ),
  );
  expect(roleApi.update).toHaveBeenCalledWith(
    'role-a',
    { name: 'Ban truyền thông', description: 'Soạn và đăng tin của hiệp hội.', version: 1 },
    expect.objectContaining({ replayOnUnauthorized: false }),
  );
  expect(roleApi.get).toHaveBeenCalledTimes(1);
  expect(onClose).not.toHaveBeenCalled();
  expect(within(dialog).getByRole('button', { name: 'Đóng' })).toBeDisabled();
  await act(async () => {
    finish({ ...role, version: 3 });
  });
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

test('A failed permission write displays the error and keeps the populated form open', async () => {
  vi.mocked(roleApi.setPermissions).mockRejectedValueOnce(
    new AppError({ category: 'forbidden', status: 403, code: 'PERMISSION_NOT_ASSIGNABLE' }),
  );
  const dialog = await editor();
  await userEvent.click(within(dialog).getByRole('checkbox', { name: /Xem sự kiện/ }));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
  expect(await within(dialog).findByText(/chỉ Quản trị hiệp hội được giữ/)).toBeVisible();
  expect(within(dialog).getByRole('textbox', { name: 'Tên vai trò' })).toHaveValue(role.name);
  expect(within(dialog).getByRole('textbox', { name: 'Mô tả' })).toHaveValue(role.description);
  expect(onClose).not.toHaveBeenCalled();
  expect(roleApi.update).not.toHaveBeenCalled();
});

test('An administrator can still intentionally clear the description', async () => {
  const dialog = await editor();
  await userEvent.clear(within(dialog).getByRole('textbox', { name: 'Mô tả' }));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(roleApi.update).toHaveBeenCalledWith(
    'role-a',
    { name: 'Biên tập viên', description: null, version: 1 },
    expect.anything(),
  );
});
