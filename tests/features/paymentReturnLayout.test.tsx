import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

it('keeps business navigation and logout on the PayOS cancellation result page', async () => {
  const intent = '11111111-1111-4111-8111-111111111111';
  const company = '22222222-2222-4222-8222-222222222222';
  installIamServer({
    ...signedInHandlers(),
    [`POST /billing-payment/api/billing/payment-intents/${intent}/refresh`]: () => ({
      status: 200,
      body: {},
    }),
    [`GET /billing-payment/api/billing/payment-intents/${intent}`]: () => ({
      status: 200,
      body: {
        intent: { paymentIntentId: intent, status: 'CANCELLED', requestedAmount: 120000 },
        invoice: { status: 'ISSUED', remainingAmount: 120000, sourceType: 'MEMBERSHIP_FEE' },
      },
    }),
    [`GET /company-membership/api/companies/${company}`]: () => ({
      status: 200,
      body: { company: { status: 'ACTIVE' } },
    }),
    [`GET /company-membership/api/companies/${company}/memberships`]: () => ({
      status: 200,
      body: { items: [], total: 0 },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  renderApp(`/payment/cancel?paymentIntentId=${intent}`, {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
      scopeId: company,
    },
  });
  expect(
    await screen.findByRole('heading', { name: 'Lần thanh toán đã kết thúc' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: 'Điều hướng Doanh nghiệp' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Quay lại trang thanh toán' })).toHaveAttribute(
    'href',
    '/business/payments',
  );
});

it('keeps retry and business navigation when PayOS verification returns 503', async () => {
  const intent = '11111111-1111-4111-8111-111111111111';
  const company = '22222222-2222-4222-8222-222222222222';
  installIamServer({
    ...signedInHandlers(),
    [`POST /billing-payment/api/billing/payment-intents/${intent}/refresh`]: () => ({
      status: 503,
      body: { code: 'PAYOS_TIMEOUT' },
    }),
    [`GET /company-membership/api/companies/${company}`]: () => ({
      status: 200,
      body: { company: { status: 'ACTIVE' } },
    }),
    [`GET /company-membership/api/companies/${company}/memberships`]: () => ({
      status: 200,
      body: { items: [], total: 0 },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  renderApp(`/payment/cancel?paymentIntentId=${intent}&returnPath=%2Fbusiness%2Fpayments`, {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
      scopeId: company,
    },
  });
  expect(
    await screen.findByRole('heading', { name: 'Chưa kiểm tra được giao dịch' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Quay lại trang thanh toán' })).toHaveAttribute(
    'href',
    '/business/payments',
  );
  expect(screen.getByRole('button', { name: 'Kiểm tra lại thanh toán' })).toBeEnabled();
  expect(screen.queryByRole('heading', { name: 'Hóa đơn đã hủy' })).not.toBeInTheDocument();
});
