import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { PaymentReturnPage } from '@/features/payment/pages/PaymentReturnPage';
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
