import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test } from 'vitest';
import { PermissionPicker } from '@/features/accessControl/components/PermissionPicker';
import type { Permission } from '@/features/accessControl/api/governanceApi';
import { groupPermissions, requiredRead } from '@/features/accessControl/model/permissionGroups';

const permission = (code: string, name: string): Permission => ({
  code,
  name,
  description: null,
  serviceName: 'community',
  isCustomAssignable: true,
  allowedScopes: ['TENANT'],
  status: 'ACTIVE',
});
const catalogue = [
  permission('COMMUNITY_CONTENT_MANAGE', 'Quản lý tin tức'),
  permission('COMMUNITY_CONTENT_READ', 'Xem tin tức'),
  permission('COMMUNITY_EVENT_READ', 'Xem sự kiện'),
  permission('INSIGHTS_AUDIT_READ', 'Xem nhật ký kiểm toán'),
];

function Harness() {
  const [selected, setSelected] = useState<string[]>([]);
  return <PermissionPicker permissions={catalogue} selected={selected} onChange={setSelected} />;
}

test('Permissions are grouped by object with the reading right first', () => {
  expect(
    groupPermissions(catalogue).map((g) => [g.label, g.permissions.map((p) => p.code)]),
  ).toEqual([
    ['Tin tức', ['COMMUNITY_CONTENT_READ', 'COMMUNITY_CONTENT_MANAGE']],
    ['Sự kiện', ['COMMUNITY_EVENT_READ']],
    ['Nhật ký & xuất dữ liệu', ['INSIGHTS_AUDIT_READ']],
  ]);
  expect(requiredRead('TENANT_PROFILE_UPDATE')).toBe('TENANT_PROFILE_READ');
  expect(requiredRead('COMMUNITY_EVENT_CHECKIN')).toBe('COMMUNITY_EVENT_READ');
  expect(requiredRead('INSIGHTS_AUDIT_READ')).toBeNull();
});

test('Choosing a manage permission also chooses its read permission; clearing read clears manage', async () => {
  render(<Harness />);
  const manage = screen.getByRole('checkbox', { name: 'Quản lý tin tức' });
  await userEvent.click(manage);
  const read = screen.getByRole('checkbox', { name: /^Xem tin tức/ });
  expect(read).toBeChecked();
  expect(read).toBeEnabled();
  expect(screen.getByText('· đi kèm')).toBeInTheDocument();
  await userEvent.click(read);
  expect(read).not.toBeChecked();
  expect(manage).not.toBeChecked();
});

test('Select all and clear act on every permission', async () => {
  render(<Harness />);
  await userEvent.click(screen.getByRole('button', { name: 'Chọn tất cả' }));
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(5);
  await userEvent.click(screen.getByRole('button', { name: 'Bỏ chọn' }));
  expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
});

test('The group checkbox selects and clears the whole group', async () => {
  render(<Harness />);
  const group = screen.getByRole('checkbox', { name: 'Chọn tất cả quyền Tin tức' });
  await userEvent.click(group);
  expect(screen.getByRole('checkbox', { name: 'Quản lý tin tức' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: /^Xem tin tức/ })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Xem sự kiện' })).not.toBeChecked();
  await userEvent.click(group);
  expect(screen.getByRole('checkbox', { name: /^Xem tin tức/ })).not.toBeChecked();
});
