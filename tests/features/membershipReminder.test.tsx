import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request }));
vi.mock('@/core/auth', () => ({
  useAuth: () => ({ accessContext: { status: 'resolved', scopeId: 'tenant' } }),
}));
import { MembershipReminderPanel } from '@/features/membership/components/MembershipReminderPanel';
afterEach(() => vi.resetAllMocks());
const path = '/company-membership/api/association/tenants/tenant/membership-reminder-policy';

it('loads the authoritative defaults and saves a new milestone with the original version', async () => {
  mock.request
    .mockResolvedValueOnce({ daysBefore: [7, 1], version: 0, isDefault: true })
    .mockResolvedValueOnce({ daysBefore: [30, 7, 1], version: 1, isDefault: false })
    .mockResolvedValue({ daysBefore: [30, 7, 1], version: 1, isDefault: false });
  const user = userEvent.setup();
  render(<MembershipReminderPanel />);
  await screen.findByText('Trước 7 ngày');
  await user.type(screen.getByLabelText('Nhắc trước số ngày'), '30');
  await user.click(screen.getByRole('button', { name: 'Thêm mốc' }));
  await user.click(screen.getByRole('button', { name: 'Lưu mốc nhắc' }));
  await screen.findByText('Đã lưu mốc nhắc gia hạn.');
  expect(mock.request.mock.calls[1]).toMatchObject([
    path,
    { method: 'PUT', body: { daysBefore: [30, 7, 1], version: 0 } },
  ]);
});
it('saves an empty list to disable reminders without creating a platform policy', async () => {
  mock.request
    .mockResolvedValueOnce({ daysBefore: [1], version: 4, isDefault: false })
    .mockResolvedValue({ daysBefore: [], version: 5, isDefault: false });
  const user = userEvent.setup();
  render(<MembershipReminderPanel />);
  await screen.findByText('Trước 1 ngày');
  await user.click(screen.getByRole('button', { name: 'Bỏ mốc 1 ngày' }));
  await user.click(screen.getByRole('button', { name: 'Lưu mốc nhắc' }));
  await waitFor(() =>
    expect(mock.request.mock.calls.some((call) => call[1]?.method === 'PUT')).toBe(true),
  );
  expect(mock.request.mock.calls[1]?.[1].body).toEqual({ daysBefore: [], version: 4 });
  expect(mock.request.mock.calls.every((call) => call[0] === path)).toBe(true);
});
it('refuses a repeated or out-of-range milestone in the editor', async () => {
  mock.request.mockResolvedValue({ daysBefore: [7, 1], version: 2, isDefault: false });
  const user = userEvent.setup();
  render(<MembershipReminderPanel />);
  await screen.findByText('Trước 7 ngày');
  await user.type(screen.getByLabelText('Nhắc trước số ngày'), '7');
  await user.click(screen.getByRole('button', { name: 'Thêm mốc' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('mốc khác nhau');
  await user.clear(screen.getByLabelText('Nhắc trước số ngày'));
  await user.type(screen.getByLabelText('Nhắc trước số ngày'), '61');
  await user.click(screen.getByRole('button', { name: 'Thêm mốc' }));
  expect(screen.queryByText('Trước 61 ngày')).not.toBeInTheDocument();
  expect(mock.request).toHaveBeenCalledTimes(1);
});
