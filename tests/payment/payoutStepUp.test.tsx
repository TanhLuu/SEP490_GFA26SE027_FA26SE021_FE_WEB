import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { PayoutAccountCard } from '@/features/payment';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', async (original) => ({
  ...(await original<typeof import('@/core/api')>()),
  apiRequest: mocks.request,
}));

const calls = () =>
  mocks.request.mock.calls.map(([path, options]) => ({
    path: String(path),
    method: (options as { method?: string } | undefined)?.method ?? 'GET',
    body: (options as { body?: Record<string, unknown> } | undefined)?.body,
  }));

test('WEB-PAY-020 [N] submitting a receiving account re-enters the password at IAM; Billing only gets the proof', async () => {
  mocks.request.mockImplementation(async (path: string, options?: { method?: string }) => {
    if (path.endsWith('/api/accounts/me/mfa')) return { enabled: true };
    if (path.endsWith('/api/accounts/me/step-up'))
      return { token: 'proof', expiresAt: '2026-11-12T00:05:00Z' };
    if (options?.method === 'PUT') return { current: null, request: null, version: 'v2' };
    return { current: null, request: null, version: null };
  });
  const user = userEvent.setup();
  render(<PayoutAccountCard tenantId="tenant-a" />);

  await user.click(await screen.findByRole('button', { name: 'Thiết lập tài khoản' }));
  await user.selectOptions(screen.getByLabelText(/Ngân hàng/), '970436');
  await user.type(screen.getByLabelText(/Số tài khoản/), '0123456789');
  await user.type(screen.getByLabelText(/Tên chủ tài khoản/), 'HIEP HOI DOANH NGHIEP');
  await user.type(screen.getByLabelText(/Client ID/), 'MERCHANT-1');
  await user.type(screen.getByLabelText(/^API Key/), 'api-key');
  await user.type(screen.getByLabelText(/Checksum Key/), 'checksum-key');
  await user.type(screen.getByLabelText(/Mật khẩu đăng nhập/), 'Password1!');
  await user.type(await screen.findByLabelText(/Mã xác thực hai lớp/), '123456');
  await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu duyệt' }));

  await waitFor(() => expect(calls().some((call) => call.method === 'PUT')).toBe(true));
  const stepUp = calls().find((call) => call.path.endsWith('/api/accounts/me/step-up'));
  const save = calls().find((call) => call.method === 'PUT');
  expect(stepUp?.body).toEqual({
    purpose: 'payout-account',
    currentPassword: 'Password1!',
    code: '123456',
  });
  expect(save?.path).toContain('/api/billing/payout-account');
  expect(save?.body).toMatchObject({
    stepUpToken: 'proof',
    accountNumber: '0123456789',
    bankBin: '970436',
  });
  expect(save?.body).not.toHaveProperty('currentPassword');
  expect(save?.body).not.toHaveProperty('code');
});
