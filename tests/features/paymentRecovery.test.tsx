import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import {
  PaymentAttemptStore,
  safePaymentReturnPath,
} from '@/features/payment/model/paymentAttempt';
import { PaymentReturnPage } from '@/features/payment/pages/PaymentReturnPage';

const mock = vi.hoisted(() => ({ request: vi.fn(), scopeType: 'COMPANY', scopeId: 'company' }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  billingPath: (p: string) => '/billing-payment' + p,
  platformTenantPath: (p: string) => '/platform-tenant' + p,
}));
vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    account: { id: 'account' },
    accessContext: { status: 'resolved', scopeType: mock.scopeType, scopeId: mock.scopeId },
  }),
}));

beforeEach(() => {
  mock.request.mockReset();
  mock.scopeType = 'COMPANY';
  mock.scopeId = 'company';
});

it('retains the same request after reload and adopts the backend request identity', () => {
  const storage = createMemoryStore();
  const first = new PaymentAttemptStore(storage, (id) => id);
  const request = first.begin('invoice');
  first.recordIntent('invoice', 'intent', 'server-request');
  const reopened = new PaymentAttemptStore(storage, (id) => id);
  expect(reopened.begin('invoice')).toMatchObject({
    clientRequestId: 'server-request',
    paymentIntentId: 'intent',
  });
  reopened.finish('invoice');
  expect(reopened.begin('invoice').clientRequestId).not.toBe(request.clientRequestId);
  expect(storage.get('invoice')).not.toContain('payUrl');
});

it('rejects unsafe payment return paths', () => {
  const paths = [
    'https://evil.test/',
    '//evil.test',
    '/admin/accounts',
    '/business/../admin/accounts',
    '/business/%2e%2e/admin',
    '/business/\\evil',
    '/business/' + 'x'.repeat(301),
  ];
  for (const [index, path] of paths.entries()) {
    expect.soft(safePaymentReturnPath(path), `unsafe path case ${index + 1}`).toBeNull();
  }
});

it('shows payment success even on the cancel route when Billing confirms payment', async () => {
  mock.request.mockResolvedValue({
    intent: { status: 'SUCCEEDED', requestedAmount: 120000 },
    invoice: { status: 'PAID', remainingAmount: 0, sourceType: 'MEMBERSHIP_FEE' },
  });
  render(
    <MemoryRouter
      initialEntries={['/payment/cancel?paymentIntentId=11111111-1111-4111-8111-111111111111']}
    >
      <PaymentReturnPage />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Thanh toán thành công' })).toBeInTheDocument();
  expect(screen.queryByText(/Bạn đã rời trang/)).not.toBeInTheDocument();
});
