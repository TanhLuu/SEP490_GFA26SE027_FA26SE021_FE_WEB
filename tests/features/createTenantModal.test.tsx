import { act, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { platformApi } from '@/features/platform/api/platformApi';
import { CreateTenantModal } from '@/features/platform/components/CreateTenantModal';
import { AppError } from '@/core/errors';

const created = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  registrationId: '22222222-2222-4222-8222-222222222222',
  administratorAccountId: '33333333-3333-4333-8333-333333333333',
  emailAccepted: true,
};
afterEach(() => vi.restoreAllMocks());

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^Tên hiệp hội/), 'Hiệp hội thử nghiệm');
  await user.type(screen.getByLabelText(/^Email liên hệ/), 'contact@example.test');
  await user.type(screen.getByLabelText(/^Tên quản trị hiệp hội/), 'Quản trị thử nghiệm');
  await user.type(screen.getByLabelText(/^Email tài khoản quản trị mới/), 'admin@example.test');
}

function modal(open: boolean) {
  return (
    <MemoryRouter>
      <CreateTenantModal open={open} onClose={() => undefined} />
    </MemoryRouter>
  );
}

function CreateFromList({ revision = 0 }: { revision?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <MemoryRouter>
      <span>Danh sách {revision}</span>
      <button type="button" onClick={() => setOpen(true)}>
        Tạo hiệp hội mới
      </button>
      <CreateTenantModal open={open} onClose={() => setOpen(false)} />
    </MemoryRouter>
  );
}

describe('CreateTenantModal request lifecycle', () => {
  it('explains creation conflicts without claiming that data was reloaded or clearing the draft', async () => {
    vi.spyOn(platformApi, 'createManagedTenant').mockRejectedValue(
      new AppError({ category: 'conflict', status: 409 }),
    );
    const user = userEvent.setup();
    render(modal(true));
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Tạo hiệp hội' }));
    expect(
      await screen.findByText(/Email quản trị hoặc mã yêu cầu tạo hiệp hội đã được sử dụng/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Dữ liệu mới nhất đã được tải lại/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Email tài khoản quản trị mới/)).toHaveValue(
      'admin@example.test',
    );
    expect(screen.getByRole('button', { name: 'Tạo hiệp hội' })).toBeEnabled();
  });
  it('announces loading, blocks duplicate submission and dismissal, then recovers after failure', async () => {
    let rejectRequest!: (error: Error) => void;
    const api = vi
      .spyOn(platformApi, 'createManagedTenant')
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectRequest = reject;
          }),
      )
      .mockResolvedValue(created);
    const user = userEvent.setup();
    render(<CreateFromList />);
    await user.click(screen.getByRole('button', { name: 'Tạo hiệp hội mới' }));
    await fill(user);
    const submit = screen.getByRole('button', { name: 'Tạo hiệp hội' });
    expect(submit).toBeEnabled();
    expect(submit).not.toHaveAttribute('aria-busy');
    expect(submit.querySelector('.animate-spin')).not.toBeInTheDocument();
    await user.dblClick(submit);
    expect(api).toHaveBeenCalledTimes(1);
    expect(submit).toHaveAttribute('aria-busy', 'true');
    expect(submit).toHaveTextContent('Đang tạo…');
    expect(submit).toBeDisabled();
    expect(submit.querySelector('.animate-spin')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Đóng' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await act(async () => rejectRequest(new Error('Unavailable')));
    await waitFor(() => expect(submit).toBeEnabled());
    expect(submit).not.toHaveAttribute('aria-busy');
    expect(submit).toHaveTextContent('Tạo hiệp hội');
    expect(submit.querySelector('.animate-spin')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Tên hiệp hội/)).toHaveValue('Hiệp hội thử nghiệm');
    await user.click(submit);
    expect(await screen.findByText('Hiệp hội đã được tạo')).toBeInTheDocument();
    expect(api).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('dialog').querySelector('.animate-spin')).not.toBeInTheDocument();
  });

  it('clears the pending spinner when a deferred creation succeeds', async () => {
    let resolveRequest!: (value: typeof created) => void;
    const api = vi.spyOn(platformApi, 'createManagedTenant').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const user = userEvent.setup();
    render(modal(true));
    await fill(user);
    const submit = screen.getByRole('button', { name: 'Tạo hiệp hội' });
    await user.dblClick(submit);
    expect(api).toHaveBeenCalledTimes(1);
    expect(submit).toHaveAttribute('aria-busy', 'true');
    expect(submit).toHaveTextContent('Đang tạo…');
    expect(submit).toBeDisabled();
    expect(submit.querySelector('.animate-spin')).toBeInTheDocument();
    await act(async () => resolveRequest(created));
    expect(await screen.findByText('Hiệp hội đã được tạo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tạo hiệp hội' })).not.toBeInTheDocument();
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('[aria-busy="true"]')).not.toBeInTheDocument();
    expect(dialog.querySelector('.animate-spin')).not.toBeInTheDocument();
    for (const close of screen.getAllByRole('button', { name: 'Đóng' })) {
      expect(close).toBeEnabled();
    }
  });

  it('keeps field limits and rejects an invalid contact phone before calling the API', async () => {
    const api = vi.spyOn(platformApi, 'createManagedTenant');
    const user = userEvent.setup();
    render(modal(true));
    await fill(user);
    const phone = screen.getByLabelText(/^Số điện thoại/);
    expect(phone).toHaveAttribute('maxlength', '10');
    expect(screen.getByLabelText(/^Địa chỉ/)).toHaveAttribute('maxlength', '500');
    await user.type(phone, '091234567');
    await user.click(screen.getByRole('button', { name: 'Tạo hiệp hội' }));
    expect(
      await screen.findByText('Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng 0.'),
    ).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('focuses the form on first opening and keeps typing focus through list rerenders', async () => {
    const user = userEvent.setup();
    const view = render(<CreateFromList />);
    await user.click(screen.getByRole('button', { name: 'Tạo hiệp hội mới' }));
    const field = screen.getByLabelText(/^Tên hiệp hội/);
    expect(field).toHaveFocus();
    await user.type(field, 'Hiệp hội');
    view.rerender(<CreateFromList revision={1} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(field).toHaveFocus();
    await user.keyboard(' Doanh nghiệp');
    expect(field).toHaveValue('Hiệp hội Doanh nghiệp');
    await user.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo hiệp hội mới' })).toHaveFocus();
  });

  it('retains the draft on backdrop clicks, traps Tab and still allows explicit dismissal', async () => {
    const api = vi.spyOn(platformApi, 'createManagedTenant');
    const user = userEvent.setup();
    render(<CreateFromList />);
    await user.click(screen.getByRole('button', { name: 'Tạo hiệp hội mới' }));
    const dialog = screen.getByRole('dialog');
    const field = screen.getByLabelText(/^Tên hiệp hội/);
    await user.type(field, 'Hiệp hội đang nhập');
    const backdrop = dialog.parentElement;
    if (!backdrop) throw new Error('Dialog backdrop is missing.');
    await user.click(backdrop);
    expect(dialog).toBeInTheDocument();
    expect(field).toHaveValue('Hiệp hội đang nhập');
    const close = screen.getByRole('button', { name: 'Đóng' });
    close.focus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Tạo hiệp hội' })).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    expect(api).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo hiệp hội mới' })).toHaveFocus();
  });

  it('preserves input and idempotency key on failure/rerender, then resets for a new opening', async () => {
    const api = vi
      .spyOn(platformApi, 'createManagedTenant')
      .mockRejectedValueOnce(new Error('Unavailable'))
      .mockResolvedValue(created);
    const user = userEvent.setup();
    const view = render(modal(true));
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Tạo hiệp hội' }));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tạo hiệp hội' })).toBeEnabled());
    view.rerender(modal(true));
    expect(screen.getByLabelText(/^Tên hiệp hội/)).toHaveValue('Hiệp hội thử nghiệm');
    await user.click(screen.getByRole('button', { name: 'Tạo hiệp hội' }));
    await screen.findByText('Hiệp hội đã được tạo');
    expect(api.mock.calls[0]?.[0].clientRequestId).toBe(api.mock.calls[1]?.[0].clientRequestId);
    view.rerender(modal(false));
    view.rerender(modal(true));
    expect(screen.getByLabelText(/^Tên hiệp hội/)).toHaveValue('');
    expect(screen.queryByText('Hiệp hội đã được tạo')).not.toBeInTheDocument();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Tạo hiệp hội' }));
    await screen.findByText('Hiệp hội đã được tạo');
    expect(api.mock.calls[2]?.[0].clientRequestId).not.toBe(api.mock.calls[0]?.[0].clientRequestId);
  });

  it('aborts an in-flight request on closing without leaving the next opening busy', async () => {
    const api = vi
      .spyOn(platformApi, 'createManagedTenant')
      .mockImplementation(() => new Promise(() => undefined));
    const user = userEvent.setup();
    const view = render(modal(true));
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Tạo hiệp hội' }));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
    const signal = api.mock.calls[0]?.[1];
    expect(signal?.aborted).toBe(false);
    view.rerender(modal(false));
    expect(signal?.aborted).toBe(true);
    view.rerender(modal(true));
    expect(screen.getByRole('button', { name: 'Tạo hiệp hội' })).toBeEnabled();
  });
});
