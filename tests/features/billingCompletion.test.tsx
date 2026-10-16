import { screen, waitFor, within } from '@testing-library/react';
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
    [`GET ${B}/receipts/${receiptId}`]: () => ({ status: 200, body: receipt }),
    [`GET /company-membership/api/companies/${company}/memberships/member/package-subscriptions`]:
      () => ({ status: 200, body: [] }),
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
  it('AA filters with canonical invoice states and never infers debt from a past date', async () => {
    const app = setup('/association/billing', aa);
    app.server.on(`GET ${B}/invoices`, () => ({
      status: 200,
      body: {
        items: [
          {
            ...invoice,
            sourceType: 'MEMBERSHIP_FEE',
            payerId: company,
            payerType: 'COMPANY',
            status: 'ISSUED',
            dueAt: '2020-01-01T00:00:00Z',
            paidAmount: 0,
          },
        ],
        total: 1,
      },
    }));
    expect(await screen.findByRole('link', { name: 'Xem hóa đơn INV-PLATFORM' })).toBeVisible();
    const status = screen.getByLabelText('Trạng thái hóa đơn');
    expect(
      within(status)
        .getAllByRole('option')
        .map((option) => (option as HTMLOptionElement).value),
    ).toEqual(['', 'ISSUED', 'PAID', 'PARTIALLY_PAID', 'VOID', 'DRAFT']);
    expect(screen.queryByText('Quá hạn')).not.toBeInTheDocument();
    expect(screen.queryByText('Hạn trả')).not.toBeInTheDocument();
    await app.user.selectOptions(status, 'VOID');
    await waitFor(() =>
      expect(requestTo(`${B}/invoices`).url.searchParams.get('status')).toBe('VOID'),
    );
    expect(requestTo(`${B}/invoices`).url.searchParams.get('payerType')).toBe('COMPANY');
    expect(requestTo(`${B}/invoices`).url.searchParams.get('iamScopeId')).toBe(tenant);
  });

  it('AA cannot bypass event registration cancellation from the invoice page', async () => {
    const app = setup(`/association/billing/invoices/${invoiceId}`, aa);
    app.server.on(`GET ${B}/invoices/${invoiceId}`, () => ({
      status: 200,
      body: {
        invoice: {
          ...invoice,
          sourceType: 'EVENT_FEE',
          payerType: 'COMPANY',
          payerId: company,
          status: 'ISSUED',
          paidAmount: 0,
        },
        lines: [],
        history: [],
      },
    }));
    expect(await screen.findByText(/Hóa đơn phí sự kiện được hủy cùng đăng ký/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Hủy hóa đơn' })).not.toBeInTheDocument();
  });

  it('AA cannot issue or cancel an invoice after any money has been confirmed', async () => {
    const app = setup(`/association/billing/invoices/${invoiceId}`, aa);
    app.server.on(`GET ${B}/invoices/${invoiceId}`, () => ({
      status: 200,
      body: {
        invoice: {
          ...invoice,
          sourceType: 'MEMBERSHIP_FEE',
          payerType: 'COMPANY',
          payerId: company,
          status: 'PARTIALLY_PAID',
          paidAmount: 25000,
        },
        lines: [],
        history: [],
      },
    }));
    expect(await screen.findByText('Thanh toán một phần')).toBeVisible();
    expect(screen.getByText(/Quyền lợi chỉ được kích hoạt sau/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Hủy hóa đơn' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Phát hành hóa đơn' })).not.toBeInTheDocument();
  });

  it('opens the SA invoice list with platform source and scope, then its detail', async () => {
    const app = setup('/admin/finance/invoices');
    await app.user.click(await screen.findByRole('link', { name: 'Xem' }));
    expect(await screen.findByRole('heading', { name: 'Hóa đơn #INV-PLATFORM' })).toBeVisible();
    const { url } = requestTo(`${B}/invoices`);
    expect(url.searchParams.get('iamScopeType')).toBe('PLATFORM');
    expect(url.searchParams.get('sourceType')).toBe('PLATFORM_SUBSCRIPTION');
    expect(url.searchParams.has('iamScopeId')).toBe(false);
  });
  it('SA can issue a receipt and inspect server receipt details', async () => {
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
  });
  it('AA reads its subscription receipts in tenant scope', async () => {
    setup(`/association/billing/subscription-invoices/${invoiceId}`, aa);
    expect(await screen.findByText('INV-PLATFORM')).toBeVisible();
    const { url } = requestTo(`${B}/invoices/${invoiceId}`);
    expect(url.searchParams.get('iamScopeType')).toBe('TENANT');
    expect(url.searchParams.get('iamScopeId')).toBe(tenant);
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
  });
  const attempt = (id: string, status: string, providerReference: string) => ({
    paymentIntentId: id,
    amount: 1200000,
    status,
    provider: 'PAYOS',
    providerReference,
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
    paidAt: status === 'SUCCEEDED' ? '2026-10-01T00:05:00Z' : null,
  });
  it('shows every payment attempt of the SA invoice on its detail page', async () => {
    const app = setup(`/admin/finance/invoices/${invoiceId}`);
    const path = `${B}/invoices/${invoiceId}/payment-attempts`;
    app.server.on(`GET ${path}`, () => ({
      status: 200,
      body: [
        attempt('55555555-5555-4555-8555-555555555552', 'SUCCEEDED', '1002'),
        attempt('55555555-5555-4555-8555-555555555551', 'CANCELLED', '1001'),
      ],
    }));
    const attempts = await screen.findByRole('region', { name: 'Các lần thanh toán' });
    expect(await within(attempts).findByText(/Mã đơn 1001/)).toBeVisible();
    expect(within(attempts).getByText(/Mã đơn 1002/)).toBeVisible();
    expect(requestTo(path).url.searchParams.get('iamScopeType')).toBe('PLATFORM');
    expect(requestTo(path).url.searchParams.has('iamScopeId')).toBe(false);
  });
  it('lists the association receivables and shows payment attempts in its tenant scope', async () => {
    const app = setup('/association/billing', aa);
    app.server.on(`GET ${B}/invoices/${invoiceId}/payment-attempts`, () => ({
      status: 200,
      body: [attempt('55555555-5555-4555-8555-555555555554', 'FAILED', '2001')],
    }));
    expect(await screen.findByRole('heading', { name: 'Hóa đơn & thanh toán' })).toBeVisible();
    await waitFor(() => {
      const list = requestTo(`${B}/invoices`).url.searchParams;
      expect(list.get('payerType')).toBe('COMPANY');
      expect(list.has('sourceType')).toBe(false);
      expect(list.get('iamScopeType')).toBe('TENANT');
    });
    await app.user.selectOptions(screen.getByLabelText(/Loại khoản thu/), 'EVENT_FEE');
    await waitFor(() =>
      expect(requestTo(`${B}/invoices`).url.searchParams.get('sourceType')).toBe('EVENT_FEE'),
    );
    await app.user.click(await screen.findByRole('link', { name: 'Xem hóa đơn INV-PLATFORM' }));
    const attempts = await screen.findByRole('region', { name: 'Các lần thanh toán' });
    expect(await within(attempts).findByText(/Mã đơn 2001/)).toBeVisible();
    const detail = requestTo(`${B}/invoices/${invoiceId}/payment-attempts`).url.searchParams;
    expect(detail.get('iamScopeType')).toBe('TENANT');
    expect(detail.get('iamScopeId')).toBe(tenant);
  });
  it('does not offer receipts for unverified transactions', async () => {
    const app = setup(`/admin/finance/invoices/${invoiceId}`);
    app.server.on(`GET ${B}/invoices/${invoiceId}/transactions`, () => ({
      status: 200,
      body: { items: [{ ...transaction, verifiedAt: null }], total: 1 },
    }));
    expect(await screen.findByRole('heading', { name: 'Hóa đơn #INV-PLATFORM' })).toBeVisible();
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
