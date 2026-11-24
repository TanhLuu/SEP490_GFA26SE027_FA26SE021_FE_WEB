import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { SupportCreateForm } from '@/features/support/components/SupportCreateForm';

const mocks = vi.hoisted(() => ({
  tenant: vi.fn(),
  created: vi.fn(),
}));
vi.mock('@/features/support/api/supportApi', () => ({
  supportApi: { createSupportRequest: mocks.tenant },
}));
beforeEach(() => {
  vi.resetAllMocks();
});
function mount() {
  return render(
    <MemoryRouter>
      <SupportCreateForm
        owner={{ kind: 'tenant', id: 'owner-a' }}
        requestPath={(id) => `/support/${id}`}
        onCreated={mocks.created}
      />
    </MemoryRouter>,
  );
}
async function fill() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/^Tiêu đề/), '  Không mở được hồ sơ  ');
  await user.type(screen.getByLabelText(/^Mô tả/), '  Vui lòng kiểm tra quyền xem hồ sơ.  ');
  return user;
}
test('WEB-SUPPORT-004 [N] AA uses tenant endpoint and fixed BizConnect recipient', async () => {
  mocks.tenant.mockResolvedValue({ supportRequestId: 'support-a' });
  mount();
  const user = await fill();
  expect(screen.queryByLabelText(/^Nơi nhận hỗ trợ/)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() =>
    expect(mocks.tenant).toHaveBeenCalledWith(
      'owner-a',
      {
        subject: 'Không mở được hồ sơ',
        description: 'Vui lòng kiểm tra quyền xem hồ sơ.',
        recipientTenantId: null,
      },
      expect.anything(),
      [],
    ),
  );
});
test('WEB-SUPPORT-006 [A] blank content is blocked even on direct form submission', () => {
  mount();
  const form = screen.getByRole('button', { name: 'Gửi yêu cầu' }).closest('form');
  if (!form) throw new Error('Support form is missing');
  fireEvent.submit(form);
  expect(screen.getByText('Vui lòng nhập tiêu đề và mô tả.')).toBeVisible();
  expect(mocks.tenant).not.toHaveBeenCalled();
});
