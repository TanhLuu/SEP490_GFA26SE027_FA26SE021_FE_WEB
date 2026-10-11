import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccessContext } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';

const B = '/billing-payment/api/billing';
const tenant = '22222222-2222-4222-8222-222222222222';
const company = '11111111-1111-4111-8111-111111111111';
const invoiceId = '33333333-3333-4333-8333-333333333333';
const transactionId = '44444444-4444-4444-8444-444444444444';
const receiptId = '55555555-5555-4555-8555-555555555555';
const refundId = '66666666-6666-4666-8666-666666666666';
const invoice = {
  invoiceId,
  sourceType: 'PLATFORM_SUBSCRIPTION',
  tenantId: tenant,
  payerId: tenant,
  invoiceNumber: 'INV-PLATFORM',
  status: 'PAID',
  totalAmount: 100000,
  paidAmount: 100000,
  version: 1,
};
const transaction = {
  paymentTransactionId: transactionId,
  transactionType: 'PAYMENT',
  status: 'SUCCEEDED',
  amount: 100000,
  verifiedAt: '2026-01-01T00:00:00Z',
};
const receipt = {
  receiptId,
  invoiceId,
  paymentTransactionId: transactionId,
  receiptNumber: 'RC-VERIFIED',
  issuedAt: '2026-01-01T00:00:00Z',
};
const refund = {
  refundId,
  invoiceId,
  originalTransactionId: transactionId,
  amount: 10000,
  reason: 'Yêu cầu khách hàng',
  status: 'REQUESTED',
};
const sa: AccessContext = {
  status: 'resolved',
  role: 'SUPER_ADMIN',
  scopeType: 'PLATFORM',
  scopeId: null,
};
const aa: AccessContext = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
};
const bo: AccessContext = {
  status: 'resolved',
  role: 'BUSINESS_OWNER',
  scopeType: 'COMPANY',
  scopeId: company,
};
function setup(path: string, context: AccessContext = sa) {
  const server = installIamServer({
    ...signedInHandlers({
      roles: context.status === 'resolved' && context.role === 'SUPER_ADMIN' ? ['SUPER_ADMIN'] : [],
    }),
    [`GET ${B}/invoices`]: () => ({ status: 200, body: { items: [invoice], total: 1 } }),
    [`GET ${B}/invoices/${invoiceId}`]: () => ({
      status: 200,
      body: { invoice, lines: [], history: [] },
    }),
    [`GET ${B}/invoices/${invoiceId}/transactions`]: () => ({
      status: 200,
      body: { items: [transaction], total: 1 },
    }),
    [`GET ${B}/invoices/${invoiceId}/receipts`]: () => ({ status: 200, body: [] }),
    [`GET ${B}/invoices/${invoiceId}/refunds`]: () => ({ status: 200, body: [refund] }),
    [`GET ${B}/receipts/${receiptId}`]: () => ({ status: 200, body: receipt }),
    [`GET ${B}/refunds/${refundId}`]: () => ({ status: 200, body: refund }),
    [`GET /company-membership/api/companies/${company}/memberships/member`]: () => ({
      status: 200,
      body: { membershipId: 'member', status: 'ACTIVE', billingInvoiceId: invoiceId },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return { server, ...renderApp(path, { storage, accessContext: context }) };
}
function requestTo(path: string, method = 'GET') {
  const calls = vi
    .mocked(fetch)
    .mock.calls.filter(
      ([url, init]) =>
        new URL(String(url), 'http://localhost').pathname === path &&
        (init?.method ?? 'GET') === method,
    );
  return { url: new URL(String(calls.at(-1)?.[0]), 'http://localhost'), init: calls.at(-1)?.[1] };
}
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});
describe('Billing API screen completion', () => {
  it('opens the SA invoice list with platform source and scope, then its detail', async () => {
    const app = setup('/admin/finance/invoices');
    await app.user.click(await screen.findByRole('link', { name: 'Chi tiết và lịch sử' }));
    expect(await screen.findByRole('heading', { name: 'Chi tiết hóa đơn' })).toBeVisible();
    const { url } = requestTo(`${B}/invoices`);
    expect(url.searchParams.get('iamScopeType')).toBe('PLATFORM');
    expect(url.searchParams.get('sourceType')).toBe('PLATFORM_SUBSCRIPTION');
    expect(url.searchParams.has('iamScopeId')).toBe(false);
  });
  it('SA can issue a receipt and inspect server receipt and refund details', async () => {
    const app = setup(`/admin/finance/invoices/${invoiceId}`);
    const path = `${B}/invoices/${invoiceId}/transactions/${transactionId}/receipt`;
    app.server.on(`POST ${path}`, () => ({ status: 200, body: receipt }));
    const button = await screen.findByRole('button', { name: 'Phát hành biên nhận' });
    await waitFor(() => expect(button).toBeEnabled());
    await app.user.click(button);
    await app.user.click(await screen.findByRole('button', { name: 'Xem biên nhận' }));
    expect(await screen.findByText('RC-VERIFIED', { selector: 'dd' })).toBeVisible();
    expect(requestTo(path, 'POST').init?.body).toBeUndefined();
    expect(requestTo(path, 'POST').url.searchParams.get('iamScopeType')).toBe('PLATFORM');
    await app.user.click(screen.getByRole('button', { name: 'Xem chi tiết hoàn tiền' }));
    await waitFor(() => expect(app.server.callsTo(`GET ${B}/refunds/${refundId}`)).toHaveLength(1));
  });
  it('allows SA platform refund approval with the PLATFORM scope', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const app = setup(`/admin/finance/invoices/${invoiceId}`);
    app.server.on(`POST ${B}/refunds/${refundId}/approve`, () => ({
      status: 200,
      body: { ...refund, status: 'APPROVED' },
    }));
    const approve = await screen.findByRole('button', { name: 'Duyệt hoàn tiền' });
    await waitFor(() => expect(approve).toBeEnabled());
    await app.user.click(approve);
    await app.user.click(await screen.findByRole('button', { name: 'Xác nhận' }));
    await waitFor(() =>
      expect(app.server.callsTo(`POST ${B}/refunds/${refundId}/approve`)).toHaveLength(1),
    );
    expect(
      requestTo(`${B}/refunds/${refundId}/approve`, 'POST').url.searchParams.get('iamScopeType'),
    ).toBe('PLATFORM');
  });
  it('AA reads its subscription receipts without platform refund actions', async () => {
    const app = setup(`/association/billing/subscription-invoices/${invoiceId}`, aa);
    expect(await screen.findByText('INV-PLATFORM')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Duyệt hoàn tiền' })).not.toBeInTheDocument();
    expect(screen.queryByText('Đề nghị hoàn tiền cho giao dịch này')).not.toBeInTheDocument();
    const { url } = requestTo(`${B}/invoices/${invoiceId}`);
    expect(url.searchParams.get('iamScopeType')).toBe('TENANT');
    expect(url.searchParams.get('iamScopeId')).toBe(tenant);
    expect(app.server.callsTo(`POST ${B}/refunds/${refundId}/approve`)).toHaveLength(0);
  });
  it('owner receipts use COMPANY scope and preserve retry after a rejected issuance', async () => {
    const app = setup('/business/payments/membership/member', bo);
    const path = `${B}/invoices/${invoiceId}/transactions/${transactionId}/receipt`;
    app.server.on(`POST ${path}`, () => ({
      status: 409,
      body: { code: 'PAYMENT_INVOICE_MISMATCH' },
    }));
    const issue = await screen.findByRole('button', { name: 'Phát hành biên nhận' });
    await app.user.click(issue);
    await waitFor(() => expect(issue).toBeEnabled());
    expect(app.server.callsTo(`POST ${path}`)).toHaveLength(1);
    app.server.on(`POST ${path}`, () => ({ status: 200, body: receipt }));
    await app.user.click(issue);
    expect(await screen.findByRole('button', { name: 'Xem biên nhận' })).toBeVisible();
    expect(requestTo(path, 'POST').url.searchParams.get('iamScopeType')).toBe('COMPANY');
    expect(requestTo(path, 'POST').url.searchParams.get('iamScopeId')).toBe(company);
    expect(screen.queryByRole('button', { name: 'Duyệt hoàn tiền' })).not.toBeInTheDocument();
  });
  it('does not offer receipts for unverified transactions', async () => {
    const app = setup(`/admin/finance/invoices/${invoiceId}`);
    app.server.on(`GET ${B}/invoices/${invoiceId}/transactions`, () => ({
      status: 200,
      body: { items: [{ ...transaction, verifiedAt: null }], total: 1 },
    }));
    expect(await screen.findByText('INV-PLATFORM')).toBeVisible();
    await waitFor(() =>
      expect(
        app.server.callsTo(`GET ${B}/invoices/${invoiceId}/transactions`).length,
      ).toBeGreaterThan(0),
    );
    expect(screen.queryByRole('button', { name: 'Phát hành biên nhận' })).not.toBeInTheDocument();
  });
  it('blocks owner access to the platform finance route', async () => {
    const app = setup(`/admin/finance/invoices/${invoiceId}`, bo);
    await waitFor(() => expect(app.session.getSnapshot().status).toBe('authenticated'));
    expect(app.server.callsTo(`GET ${B}/invoices/${invoiceId}`)).toHaveLength(0);
  });
});
