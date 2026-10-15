import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { platformApi } from '@/features/platform/api/platformApi';
import { CreateTenantModal } from '@/features/platform/components/CreateTenantModal';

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

describe('CreateTenantModal request lifecycle', () => {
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
