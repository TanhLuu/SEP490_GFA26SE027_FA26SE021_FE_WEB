import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { SupportCreateForm } from '@/features/platform/components/SupportCreateForm';
import { AppError } from '@/core/errors';

const mocks = vi.hoisted(() => ({
  recipients: vi.fn(),
  company: vi.fn(),
  tenant: vi.fn(),
  created: vi.fn(),
}));
vi.mock('@/features/platform/api/platformApi', () => ({
  platformApi: {
    companySupportRecipients: mocks.recipients,
    createCompanySupportRequest: mocks.company,
    createSupportRequest: mocks.tenant,
  },
}));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.recipients.mockResolvedValue([{ tenantId: 'tenant-a', displayName: 'Hiệp hội A' }]);
});
function mount(kind: 'company' | 'tenant' = 'company') {
  return render(
    <MemoryRouter>
      <SupportCreateForm
        owner={{ kind, id: 'owner-a' }}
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
test('WEB-SUPPORT-001 [N] Business sends to BizConnect without association recipient', async () => {
  mocks.company.mockResolvedValue({ supportRequestId: 'support-a' });
  mount();
  const user = await fill();
  await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() => expect(mocks.company).toHaveBeenCalled());
  expect(mocks.company.mock.calls[0]?.slice(0, 2)).toEqual([
    'owner-a',
    {
      subject: 'Không mở được hồ sơ',
      description: 'Vui lòng kiểm tra quyền xem hồ sơ.',
      recipientTenantId: null,
    },
  ]);
  expect(mocks.created).toHaveBeenCalledTimes(1);
});
test('WEB-SUPPORT-002 [N] Business selects a related association as recipient', async () => {
  mocks.company.mockResolvedValue({ supportRequestId: 'support-a' });
  mount();
  const user = await fill();
  await user.selectOptions(screen.getByLabelText(/^Nơi nhận hỗ trợ/), 'association');
  await screen.findByRole('option', { name: 'Hiệp hội A' });
  await user.selectOptions(screen.getByLabelText(/^Hiệp hội liên quan/), 'tenant-a');
  await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() => expect(mocks.company).toHaveBeenCalled());
  expect(mocks.company.mock.calls[0]?.[1]).toMatchObject({ recipientTenantId: 'tenant-a' });
});
test('WEB-SUPPORT-003 [A] cannot submit association support without a recipient', async () => {
  mount();
  const user = await fill();
  await user.selectOptions(screen.getByLabelText(/^Nơi nhận hỗ trợ/), 'association');
  expect(screen.getByRole('button', { name: 'Gửi yêu cầu' })).toBeDisabled();
  expect(mocks.company).not.toHaveBeenCalled();
});
test('WEB-SUPPORT-004 [N] AA uses tenant endpoint and fixed BizConnect recipient', async () => {
  mocks.tenant.mockResolvedValue({ supportRequestId: 'support-a' });
  mount('tenant');
  const user = await fill();
  expect(screen.queryByLabelText(/^Nơi nhận hỗ trợ/)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() => expect(mocks.tenant).toHaveBeenCalled());
  expect(mocks.company).not.toHaveBeenCalled();
});
test('WEB-SUPPORT-005 [A] platform support remains usable when recipient lookup fails', async () => {
  mocks.recipients.mockRejectedValue(new AppError({ category: 'network' }));
  mocks.company.mockResolvedValue({ supportRequestId: 'support-a' });
  mount();
  const user = await fill();
  await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
  await waitFor(() => expect(mocks.company).toHaveBeenCalledTimes(1));
});
test('WEB-SUPPORT-006 [A] blank content is blocked even on direct form submission', () => {
  mount();
  const form = screen.getByRole('button', { name: 'Gửi yêu cầu' }).closest('form');
  if (!form) throw new Error('Support form is missing');
  fireEvent.submit(form);
  expect(screen.getByText('Vui lòng nhập tiêu đề và mô tả.')).toBeVisible();
  expect(mocks.company).not.toHaveBeenCalled();
});
