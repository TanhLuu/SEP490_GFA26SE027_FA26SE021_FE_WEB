import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({
  request: vi.fn(),
  auth: {
    account: { id: 'account' },
    accessContext: {
      status: 'resolved',
      scopeType: 'COMPANY',
      scopeId: '11111111-1111-4111-8111-111111111111',
    },
  },
}));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  billingPath: (p: string) => '/billing-payment' + p,
}));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request }));
vi.mock('@/core/auth', () => ({ useAuth: () => mock.auth }));
import { PaymentReturnPage } from '@/features/payment/pages/PaymentReturnPage';
import { PaymentChannelsPage } from '@/features/financeOperations/pages/PaymentChannelsPage';
const intent = '55555555-5555-4555-8555-555555555555';
afterEach(() => mock.request.mockReset());
it('does not accept success=true as payment evidence and refreshes in the current scope', async () => {
  mock.request.mockResolvedValueOnce(undefined).mockResolvedValueOnce({
    intent: { paymentIntentId: intent, status: 'PENDING', requestedAmount: 50000 },
    invoice: { status: 'ISSUED', remainingAmount: 50000 },
  });
  render(
    <MemoryRouter initialEntries={[`/payment/return?paymentIntentId=${intent}&success=true`]}>
      <PaymentReturnPage />
    </MemoryRouter>,
  );
  await screen.findByText(/Chưa xác nhận thanh toán đủ/);
  expect(screen.queryByText('Đã thanh toán.')).not.toBeInTheDocument();
  expect(mock.request.mock.calls[0]?.[1]).toMatchObject({
    method: 'POST',
    replayOnUnauthorized: false,
    query: { iamScopeType: 'COMPANY', iamScopeId: mock.auth.accessContext.scopeId },
  });
});
it('only shows paid after the server returns a paid invoice', async () => {
  mock.request.mockResolvedValueOnce(undefined).mockResolvedValueOnce({
    intent: { paymentIntentId: intent, status: 'SUCCEEDED', requestedAmount: 50000 },
    invoice: { status: 'PAID', remainingAmount: 0 },
  });
  render(
    <MemoryRouter initialEntries={[`/payment/cancel?paymentIntentId=${intent}`]}>
      <PaymentReturnPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Đã thanh toán.')).toBeInTheDocument();
});
it('does not call Billing with a missing or malformed intent', () => {
  render(
    <MemoryRouter initialEntries={['/payment/return?paymentIntentId=bad&success=true']}>
      <PaymentReturnPage />
    </MemoryRouter>,
  );
  expect(mock.request).not.toHaveBeenCalled();
  expect(screen.getByText(/Đường dẫn chưa đủ thông tin/)).toBeInTheDocument();
});
it('lists the channels and switches through the platform admin endpoint', async () => {
  const user = userEvent.setup();
  mock.request.mockResolvedValue([
    { paymentChannelId: intent, displayName: 'PayOS', providerCode: 'PAYOS', status: 'INACTIVE' },
  ]);
  render(<PaymentChannelsPage />);
  await screen.findByText('PayOS');
  await user.click(screen.getByRole('button', { name: 'Kích hoạt' }));
  const confirm = screen.getAllByRole('button', { name: 'Kích hoạt' }).at(-1);
  if (!confirm) throw new Error('Confirmation button missing');
  await user.click(confirm);
  expect(mock.request.mock.calls.find(([p]) => p.endsWith('/activate'))?.[1]).toMatchObject({
    method: 'POST',
    replayOnUnauthorized: false,
    query: { iamScopeType: 'PLATFORM' },
  });
});

it('SA only sees PayOS and does not load merchant data for unsupported channels', async () => {
  mock.request.mockImplementation(async (path) =>
    path.endsWith('/merchant')
      ? { merchantId: null, credentialConfigured: false, version: null }
      : [
          {
            paymentChannelId: 'supported',
            providerCode: 'PAYOS',
            displayName: 'PayOS',
            status: 'ACTIVE',
          },
          {
            paymentChannelId: 'unsupported',
            providerCode: 'UNSUPPORTED',
            displayName: 'Unsupported gateway',
            status: 'ACTIVE',
          },
        ],
  );
  render(<PaymentChannelsPage />);
  expect(await screen.findByRole('heading', { name: 'PayOS' })).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Thiết lập tài khoản' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Unsupported gateway' })).not.toBeInTheDocument();
  expect(mock.request.mock.calls.some(([path]) => path.includes('/unsupported/merchant'))).toBe(
    false,
  );
});

it('warns about a shared PayOS channel while preserving merchant configuration access', async () => {
  mock.request.mockImplementation(async (path) =>
    path.endsWith('/merchant')
      ? {
          merchantId: 'shared-client',
          credentialConfigured: true,
          version: 'version',
          sharedWithOtherUnits: true,
        }
      : [
          {
            paymentChannelId: 'supported',
            providerCode: 'PAYOS',
            displayName: 'PayOS',
            status: 'ACTIVE',
          },
        ],
  );
  render(<PaymentChannelsPage />);
  expect(await screen.findByText(/Kênh PayOS này đang được nhiều đơn vị sử dụng/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Chỉnh sửa tài khoản' })).toBeEnabled();
});
