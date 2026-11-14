import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { ErrorBlock } from '@/shared/ui/DataState';
import { FormDialog } from '@/shared/ui/FormDialog';
import { PasswordField } from '@/shared/ui/PasswordField';
import { AppError } from '@/core/errors';
test('WEB-UI-001 [N] confirmation is explicit and Escape cancels without confirming', async () => {
  const confirm = vi.fn(),
    cancel = vi.fn();
  render(
    <ConfirmDialog
      open
      title="Xóa cuộc trò chuyện"
      confirmLabel="Xóa"
      onConfirm={confirm}
      onCancel={cancel}
    />,
  );
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(confirm).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Xóa' }));
  expect(confirm).toHaveBeenCalledTimes(1);
});
test('WEB-UI-002 [A] busy confirmation cannot dismiss or submit again', async () => {
  const confirm = vi.fn(),
    cancel = vi.fn();
  render(
    <ConfirmDialog
      open
      busy
      title="Xóa cuộc trò chuyện"
      confirmLabel="Xóa"
      onConfirm={confirm}
      onCancel={cancel}
    />,
  );
  fireEvent.keyDown(document, { key: 'Escape' });
  const form = screen.getByRole('dialog').querySelector('form');
  if (!form) throw new Error('Confirmation form is missing');
  fireEvent.submit(form);
  await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
  expect(cancel).not.toHaveBeenCalled();
  expect(confirm).not.toHaveBeenCalled();
});
test('WEB-UI-003 [N] retry action reports a safe error and invokes a fresh load', async () => {
  const retry = vi.fn();
  render(<ErrorBlock error={new AppError({ category: 'network' })} onRetry={retry} />);
  expect(screen.getByRole('alert')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: /Thử lại/ }));
  expect(retry).toHaveBeenCalledTimes(1);
});
test('WEB-UI-004 [N] password visibility toggle retains the entered value', async () => {
  render(<PasswordField label="Mật khẩu" defaultValue="fixture-value" />);
  const input = screen.getByLabelText('Mật khẩu');
  expect(input).toHaveAttribute('type', 'password');
  await userEvent.click(screen.getByRole('button'));
  expect(input).toHaveAttribute('type', 'text');
  expect(input).toHaveValue('fixture-value');
});
test('WEB-UI-005 [N] dragging from a form field to the backdrop does not dismiss the modal', () => {
  const close = vi.fn();
  render(
    <FormDialog open title="Thông tin" onClose={close}>
      <label>
        Tên
        <input aria-label="Tên" />
      </label>
    </FormDialog>,
  );
  const input = screen.getByLabelText('Tên');
  const backdrop = screen.getByRole('dialog').parentElement;
  if (!backdrop) throw new Error('Form dialog backdrop is missing');

  fireEvent.pointerDown(input);
  fireEvent.click(backdrop);

  expect(close).not.toHaveBeenCalled();
});
test('WEB-UI-006 [N] clicking the form dialog backdrop dismisses the modal', () => {
  const close = vi.fn();
  render(
    <FormDialog open title="Thông tin" onClose={close}>
      <p>Nội dung</p>
    </FormDialog>,
  );
  const backdrop = screen.getByRole('dialog').parentElement;
  if (!backdrop) throw new Error('Form dialog backdrop is missing');

  fireEvent.pointerDown(backdrop);
  fireEvent.click(backdrop);

  expect(close).toHaveBeenCalledTimes(1);
});
