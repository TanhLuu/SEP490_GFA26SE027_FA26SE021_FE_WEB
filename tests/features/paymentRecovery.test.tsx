import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import {
  isSupportedPaymentAmount,
  PaymentAttemptStore,
  paymentAttemptFinished,
  safePaymentReturnPath,
} from '@/features/payment/model/paymentAttempt';
import { notificationTarget } from '@/features/notification/model/notifications';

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
import { PaymentReturnPage } from '@/features/payment/pages/PaymentReturnPage';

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

it('does not launch if reference persistence is unavailable or corrupt', () => {
  const unavailable = new PaymentAttemptStore(
    { get: () => null, set: () => {}, remove: () => {} },
    (id) => id,
  );
  expect(() => unavailable.begin('invoice')).toThrow(/Không thể lưu/);
  const storage = createMemoryStore();
  storage.set('invoice', '{broken');
  expect(() => new PaymentAttemptStore(storage, (id) => id).begin('invoice')).toThrow(
    /Không đọc được/,
  );
});

it('retains failed attempts with provider funds until reconciliation', () => {
  expect(paymentAttemptFinished({ status: 'FAILED', providerAmountPaid: 1000 })).toBe(false);
  expect(paymentAttemptFinished({ status: 'EXPIRED', providerAmountPaid: 0 })).toBe(true);
  expect(paymentAttemptFinished({ status: 'PENDING' }, 'PAID')).toBe(true);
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

it('preserves a valid invoice context without treating a redirect as paid', async () => {
  mock.request.mockResolvedValue({
    intent: { status: 'PENDING', requestedAmount: 2000 },
    invoice: { status: 'ISSUED', remainingAmount: 2000, sourceType: 'MEMBERSHIP_FEE' },
  });
  render(
    <MemoryRouter
      initialEntries={[
        '/payment/return?paymentIntentId=11111111-1111-4111-8111-111111111111&returnPath=%2Fbusiness%2Fpayments%2Fmembership%2Fmember',
      ]}
    >
      <PaymentReturnPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/Chưa xác nhận thanh toán đủ/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Quay lại trang thanh toán' })).toHaveAttribute(
    'href',
    '/business/payments/membership/member',
  );
  expect(mock.request.mock.calls[0]?.[0]).toContain('/refresh');
});

it.each([
  ['PLATFORM_SUBSCRIPTION', '/association/subscription'],
  ['MEMBERSHIP_FEE', '/business/payments'],
  ['EVENT_FEE', '/business/community/events'],
])(
  'uses authoritative source %s when the redirect omits its context',
  async (sourceType, target) => {
    mock.request.mockResolvedValue({
      intent: { status: 'SUCCEEDED', requestedAmount: 2000 },
      invoice: { status: 'PAID', remainingAmount: 0, sourceType },
    });
    render(
      <MemoryRouter
        initialEntries={['/payment/return?paymentIntentId=11111111-1111-4111-8111-111111111111']}
      >
        <PaymentReturnPage />
      </MemoryRouter>,
    );
    await screen.findByText('Đã thanh toán.');
    expect(screen.getByRole('link', { name: 'Quay lại trang thanh toán' })).toHaveAttribute(
      'href',
      target,
    );
  },
);

it('routes renewal reminders to the AA subscription workspace', () => {
  expect(
    notificationTarget('/association', { objectType: 'PLATFORM_SUBSCRIPTION', objectId: 'term' }),
  ).toBe('/association/subscription');
  expect(
    notificationTarget('/business', { objectType: 'PLATFORM_SUBSCRIPTION', objectId: 'term' }),
  ).toBeNull();
});

it('enforces payment amount boundaries and integer precision', () => {
  const amounts = [
    [999, false],
    [1000, true],
    [1000.5, false],
    [50000000, true],
    [50000001, false],
  ] as const;
  for (const [amount, valid] of amounts) {
    expect.soft(isSupportedPaymentAmount(amount), `amount ${amount}`).toBe(valid);
  }
});

it('shows an unpaid invoice on the cancel route without claiming that it was voided', async () => {
  mock.request.mockResolvedValue({
    intent: { status: 'PENDING', requestedAmount: 120000 },
    invoice: { status: 'ISSUED', remainingAmount: 120000, sourceType: 'MEMBERSHIP_FEE' },
  });
  render(
    <MemoryRouter
      initialEntries={[
        '/payment/cancel?paymentIntentId=11111111-1111-4111-8111-111111111111&status=PAID&cancel=true',
      ]}
    >
      <PaymentReturnPage />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole('heading', { name: 'Bạn đã rời trang thanh toán' }),
  ).toBeInTheDocument();
  expect(screen.getByText(/tiếp tục hoặc hủy yêu cầu mua gói/)).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Hóa đơn đã hủy' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Thanh toán thành công' })).not.toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'Kiểm tra lại thanh toán' })).toHaveLength(1);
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

it.each([
  ['', '/business/payments'],
  [
    '&returnPath=%2Fbusiness%2Fpayments%2Fmembership%2Fmember',
    '/business/payments/membership/member',
  ],
])(
  'returns to package selection only after Billing confirms cancellation %s',
  async (query, target) => {
    mock.request.mockResolvedValue({
      intent: { status: 'CANCELLED', requestedAmount: 120000 },
      invoice: { status: 'VOID', remainingAmount: 0, sourceType: 'MEMBERSHIP_FEE' },
    });
    render(
      <MemoryRouter
        initialEntries={[
          `/payment/cancel?paymentIntentId=11111111-1111-4111-8111-111111111111${query}`,
        ]}
      >
        <Routes>
          <Route path="/payment/cancel" element={<PaymentReturnPage />} />
          <Route path={target} element={<h1>Chọn gói hội viên</h1>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Chọn gói hội viên' })).toBeInTheDocument();
  },
);

it('keeps a cancelled attempt with money on the result page for checking', async () => {
  mock.request.mockResolvedValue({
    intent: { status: 'CANCELLED', requestedAmount: 120000, providerAmountPaid: 1000 },
    invoice: { status: 'ISSUED', remainingAmount: 120000, sourceType: 'MEMBERSHIP_FEE' },
  });
  render(
    <MemoryRouter
      initialEntries={['/payment/cancel?paymentIntentId=11111111-1111-4111-8111-111111111111']}
    >
      <PaymentReturnPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/PayOS đã ghi nhận tiền/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Kiểm tra lại thanh toán' })).toBeEnabled();
});

it('AA reconciles its cancelled Platform purchase before returning to plan selection', async () => {
  mock.scopeType = 'TENANT';
  mock.scopeId = 'tenant';
  mock.request.mockResolvedValue({
    intent: { status: 'CANCELLED', requestedAmount: 100000 },
    invoice: {
      status: 'VOID',
      remainingAmount: 0,
      sourceType: 'PLATFORM_SUBSCRIPTION',
      sourceId: 'term',
      tenantId: 'tenant',
    },
  });
  render(
    <MemoryRouter
      initialEntries={['/payment/cancel?paymentIntentId=11111111-1111-4111-8111-111111111111']}
    >
      <Routes>
        <Route path="/payment/cancel" element={<PaymentReturnPage />} />
        <Route path="/association/subscription" element={<h1>Chọn gói nền tảng</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Chọn gói nền tảng' })).toBeInTheDocument();
  expect(mock.request.mock.calls.map((call) => call[0])).toEqual([
    '/billing-payment/api/billing/payment-intents/11111111-1111-4111-8111-111111111111/refresh',
    '/billing-payment/api/billing/payment-intents/11111111-1111-4111-8111-111111111111',
    '/platform-tenant/api/tenants/tenant/subscriptions/term/reconcile',
  ]);
});
