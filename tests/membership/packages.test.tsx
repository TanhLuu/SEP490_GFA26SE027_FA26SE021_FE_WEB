import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { MembershipPackageCard } from '@/features/membership/components/MembershipPackageCard';
const pkg = {
  name: 'Hội viên tiêu chuẩn',
  code: 'STANDARD',
  price: 1200000,
  billingCycle: 'YEARLY',
  status: 'ACTIVE',
};
test('WEB-MEMBER-001 [N] read-only staff can see package but cannot edit or stop sales', () => {
  render(
    <MembershipPackageCard
      pkg={pkg}
      fields={[]}
      writable={false}
      onEdit={vi.fn()}
      onToggleStatus={vi.fn()}
    />,
  );
  expect(screen.getByText('Hội viên tiêu chuẩn')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Sửa gói' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Ngừng bán' })).toBeDisabled();
});
test('WEB-MEMBER-002 [N] AA edits the displayed package and stops sales', async () => {
  const edit = vi.fn(),
    toggle = vi.fn();
  render(
    <MembershipPackageCard pkg={pkg} fields={[]} writable onEdit={edit} onToggleStatus={toggle} />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Sửa gói' }));
  await userEvent.click(screen.getByRole('button', { name: 'Ngừng bán' }));
  expect(edit).toHaveBeenCalledWith(pkg);
  expect(toggle).toHaveBeenCalledWith(pkg, true);
});
test('WEB-MEMBER-003 [N] inactive package offers reopening rather than stopping', async () => {
  const inactive = { ...pkg, status: 'INACTIVE' },
    toggle = vi.fn();
  render(
    <MembershipPackageCard
      pkg={inactive}
      fields={[]}
      writable
      onEdit={vi.fn()}
      onToggleStatus={toggle}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Mở bán lại' }));
  expect(toggle).toHaveBeenCalledWith(inactive, false);
});
