import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';

it('keeps the consequences visible without expanding another control', () => {
  render(
    <ConfirmDialog
      open
      title="Chấm dứt tư cách hội viên"
      description="Quyền hội viên sẽ kết thúc ngay. Muốn tham gia lại, doanh nghiệp cần xin gia nhập và mua gói mới."
      confirmLabel="Chấm dứt"
      onConfirm={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveAccessibleDescription(
    'Quyền hội viên sẽ kết thúc ngay. Muốn tham gia lại, doanh nghiệp cần xin gia nhập và mua gói mới.',
  );
  expect(within(dialog).getByText(/Muốn tham gia lại/)).toBeVisible();
  expect(within(dialog).queryByText('Xem chi tiết tác động')).not.toBeInTheDocument();
  expect(dialog.querySelector('details')).toBeNull();
});

it('still requires a reason for administrative decisions and labels the action clearly', async () => {
  const confirm = vi.fn().mockResolvedValue(true);
  const user = userEvent.setup();
  render(
    <ConfirmOperation title="Đình chỉ doanh nghiệp" reason disabled={false} onConfirm={confirm} />,
  );
  await user.click(screen.getByRole('button', { name: 'Đình chỉ doanh nghiệp' }));
  const dialog = screen.getByRole('dialog');
  const submit = within(dialog).getByRole('button', { name: 'Đình chỉ doanh nghiệp' });
  expect(submit).toBeDisabled();
  const input = within(dialog).getByLabelText(/Lý do đình chỉ doanh nghiệp/);
  await user.type(input, '   ');
  expect(submit).toBeDisabled();
  await user.clear(input);
  await user.type(input, '  Cần xác minh hồ sơ  ');
  await user.click(submit);
  expect(confirm).toHaveBeenCalledWith('Cần xác minh hồ sơ');
});
