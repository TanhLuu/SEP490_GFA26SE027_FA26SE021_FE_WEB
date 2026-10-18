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
    [`POST ${B}/payment-intents/55555555-5555-4555-8555-555555555551/refresh`]: () => ({
      status: 200,
      body: {},
    }),
    [`POST ${B}/payment-intents/55555555-5555-4555-8555-555555555552/refresh`]: () => ({
      status: 200,
      body: {},
    }),
    [`POST ${B}/payment-intents/55555555-5555-4555-8555-555555555554/refresh`]: () => ({
      status: 200,
      body: {},
    }),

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
  it.each([
    ['SA', `/admin/finance/invoices/${invoiceId}`, sa],
    ['AA', `/association/billing/invoices/${invoiceId}`, aa],
    ['Business', '/business/payments', bo],
  ] as const)(
    '%s shows the invoice promotion snapshot and its original, discount and final amounts',
    async (role, path, context) => {
      const app = setup(path, context);
      const promoted = {
        ...invoice,
        payerType: 'COMPANY',
        payerId: company,
        payeeType: 'TENANT',
        payeeId: tenant,
        sourceType: 'MEMBERSHIP_FEE',
        subtotal: 1200000,
        discountAmount: 60000,
        discountDescription: 'Ưu đãi t10',
        totalAmount: 1140000,
        paidAmount: 1140000,
      };
      app.server.on(`GET ${B}/invoices/${invoiceId}`, () => ({
        status: 200,
        body: { invoice: promoted, lines: [], history: [] },
      }));
      app.server.on(`GET ${B}/invoices`, () => ({
        status: 200,
        body: { items: [promoted], total: 1 },
      }));
      // Payer summary exposes the persisted discount and final total, without the administrative subtotal field.
      app.server.on(`GET ${B}/invoices/${invoiceId}/checkout-summary`, () => ({
        status: 200,
        body: {
          invoiceId,
          status: 'PAID',
          totalAmount: 1140000,
          paidAmount: 1140000,
          discountAmount: 60000,
          discountDescription: 'Ưu đãi t10',
        },
      }));
      if (role === 'Business')
        await app.user.click(await screen.findByRole('button', { name: 'Xem chi tiết' }));
      const promotion = await screen.findByRole('region', { name: 'Ưu đãi áp dụng' });
      expect(within(promotion).getByText('Ưu đãi t10')).toBeVisible();
      expect(within(promotion).getByText('1.200.000 đ')).toBeVisible();
      expect(within(promotion).getByText('−60.000 đ')).toBeVisible();
      expect(within(promotion).getByText('1.140.000 đ')).toBeVisible();
    },
  );

  it('AA filters with canonical invoice states and never infers debt from a past date', async () => {
    const app = setup('/association/billing', aa);
    app.server.on(`GET /company-membership/api/association/tenants/${tenant}/memberships`, () => ({
      status: 200,
      body: { items: [{ companyId: company, companyName: 'Biz1710', status: 'ACTIVE' }], total: 1 },
    }));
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
    expect(await screen.findByText('Biz1710')).toBeVisible();
    const status = screen.getByLabelText('Trạng thái hóa đơn');
    expect(
      within(status)
        .getAllByRole('option')
        .map((option) => (option as HTMLOptionElement).value),
    ).toEqual(['', 'ISSUED', 'PAID', 'VOID', 'DRAFT']);
    expect(screen.queryByText('Quá hạn')).not.toBeInTheDocument();
    expect(screen.queryByText('Hạn trả')).not.toBeInTheDocument();
    await app.user.selectOptions(status, 'VOID');
    await waitFor(() =>
      expect(requestTo(`${B}/invoices`).url.searchParams.get('status')).toBe('VOID'),
    );
    expect(requestTo(`${B}/invoices`).url.searchParams.get('payerType')).toBe('COMPANY');
    expect(requestTo(`${B}/invoices`).url.searchParams.get('iamScopeId')).toBe(tenant);
  });

  it('AA can cancel its unpaid event invoice after confirmation', async () => {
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
    app.server.on(`POST ${B}/invoices/${invoiceId}/void`, () => ({ status: 200, body: {} }));
    expect(
      await screen.findByText(/Hủy hóa đơn chưa thu tiền sẽ đóng thanh toán PayOS/),
    ).toBeVisible();
    await app.user.click(screen.getByRole('button', { name: 'Hủy hóa đơn' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    await app.user.click(within(dialog).getByRole('button', { name: 'Hủy hóa đơn' }));
    await waitFor(() =>
      expect(app.server.callsTo(`POST ${B}/invoices/${invoiceId}/void`)).toHaveLength(1),
    );
    expect(
      requestTo(`${B}/invoices/${invoiceId}/void`, 'POST').url.searchParams.get('iamScopeId'),
    ).toBe(tenant);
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
          status: 'PAID',
          paidAmount: invoice.totalAmount,
        },
        lines: [],
        history: [],
      },
    }));
    expect(await screen.findByText('Đã thanh toán')).toBeVisible();
    expect(screen.queryByText('Thanh toán một phần')).not.toBeInTheDocument();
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
  it('SA reads the automatically issued receipt without a write request', async () => {
    const app = setup(`/admin/finance/invoices/${invoiceId}`);
    app.server.on(`GET ${B}/invoices/${invoiceId}/receipts`, () => ({
      status: 200,
      body: [receipt],
    }));
    await app.user.click(await screen.findByRole('button', { name: 'Xem biên nhận' }));
    expect(await screen.findByText('RC-VERIFIED', { selector: 'dd' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Phát hành biên nhận' })).not.toBeInTheDocument();
    expect(
      app.server.callsTo(`POST ${B}/invoices/${invoiceId}/transactions/${transactionId}/receipt`),
    ).toHaveLength(0);
    expect(requestTo(`${B}/receipts/${receiptId}`).url.searchParams.get('iamScopeType')).toBe(
      'PLATFORM',
    );
  });
  it('AA reads its subscription receipts in tenant scope', async () => {
    setup(`/association/billing/subscription-invoices/${invoiceId}`, aa);
    expect(await screen.findByText('INV-PLATFORM')).toBeVisible();
    const { url } = requestTo(`${B}/invoices/${invoiceId}`);
    expect(url.searchParams.get('iamScopeType')).toBe('TENANT');
    expect(url.searchParams.get('iamScopeId')).toBe(tenant);
  });
  it('owner reads automatic receipt details using COMPANY scope without issuing one', async () => {
    const app = setup('/business/payments', bo);
    const ownInvoice = {
      ...invoice,
      sourceType: 'MEMBERSHIP_FEE',
      payerType: 'COMPANY',
      payerId: company,
    };
    app.server.on(`GET ${B}/invoices`, () => ({
      status: 200,
      body: { items: [ownInvoice], total: 1 },
    }));
    app.server.on(`GET ${B}/invoices/${invoiceId}/checkout-summary`, () => ({
      status: 200,
      body: ownInvoice,
    }));
    app.server.on(`GET ${B}/invoices/${invoiceId}/receipts`, () => ({
      status: 200,
      body: [receipt],
    }));
    await app.user.click(await screen.findByRole('button', { name: 'Xem chi tiết' }));
    await app.user.click(await screen.findByText('Giao dịch và biên nhận'));
    await app.user.click(await screen.findByRole('button', { name: 'Xem biên nhận' }));
    expect(await screen.findByText('RC-VERIFIED', { selector: 'dd' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Phát hành biên nhận' })).not.toBeInTheDocument();
    expect(
      app.server.callsTo(`POST ${B}/invoices/${invoiceId}/transactions/${transactionId}/receipt`),
    ).toHaveLength(0);
    expect(requestTo(`${B}/receipts/${receiptId}`).url.searchParams.get('iamScopeType')).toBe(
      'COMPANY',
    );
    expect(requestTo(`${B}/receipts/${receiptId}`).url.searchParams.get('iamScopeId')).toBe(
      company,
    );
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
  it.each([
    [`/admin/finance/invoices/${invoiceId}`, sa, 'PLATFORM', undefined],
    [`/association/billing/invoices/${invoiceId}`, aa, 'TENANT', tenant],
  ] as const)(
    'synchronizes PayOS facts in the verified invoice scope on %s',
    async (path, context, scope, scopeId) => {
      const app = setup(path, context);
      const intentId = '55555555-5555-4555-8555-555555555551';
      let synchronized = false;
      app.server.on(`GET ${B}/invoices/${invoiceId}/payment-attempts`, () => ({
        status: 200,
        body: [
          {
            paymentIntentId: intentId,
            provider: 'PAYOS',
            providerReference: '1001',
            amount: 100000,
            status: synchronized ? 'CANCELLED' : 'PENDING',
            providerStatus: synchronized ? 'CANCELLED' : 'PENDING',
            createdAt: '2026-10-01T00:00:00Z',
            updatedAt: '2026-10-01T00:00:00Z',
            paidAt: null,
          },
        ],
      }));
      app.server.on(`POST ${B}/payment-intents/${intentId}/refresh`, () => {
        synchronized = true;
        return { status: 200, body: {} };
      });
      const region = await screen.findByRole('region', { name: 'Các lần thanh toán' });
      expect(await within(region).findByText('Đã hủy', { selector: 'span' })).toBeVisible();
      const request = requestTo(`${B}/payment-intents/${intentId}/refresh`, 'POST');
      expect(request.url.searchParams.get('iamScopeType')).toBe(scope);
      expect(request.url.searchParams.get('iamScopeId')).toBe(scopeId ?? null);
      expect(app.server.callsTo(`GET ${B}/invoices/${invoiceId}`).length).toBeGreaterThan(1);
    },
  );
  it('SA drills down association revenue into paid invoices and their details without receiver cancellation', async () => {
    const app = setup('/admin/finance/invoices?tab=associations');
    app.server.on(`GET /company-membership/api/admin/companies/${company}`, () => ({
      status: 200,
      body: { profile: { company: { displayName: 'Biz1710', legalName: 'TanhBiz' } } },
    }));
    const receivable = {
      ...invoice,
      sourceType: 'MEMBERSHIP_FEE',
      payerType: 'COMPANY',
      payerId: company,
      payeeType: 'TENANT',
      payeeId: tenant,
      paidAt: '2026-10-18T00:00:00Z',
    };
    app.server.on('GET /billing-payment/api/admin/billing/association-revenue', () => ({
      status: 200,
      body: {
        fromDate: '2026-10-01',
        toDate: '2026-10-18',
        totals: {
          membershipRevenue: 100000,
          eventRevenue: 0,
          totalRevenue: 100000,
          invoiceCount: 1,
        },
        associations: {
          items: [
            {
              tenantId: tenant,
              membershipRevenue: 100000,
              eventRevenue: 0,
              totalRevenue: 100000,
              invoiceCount: 1,
            },
          ],
          total: 1,
        },
      },
    }));
    app.server.on(`GET ${B}/invoices`, () => ({
      status: 200,
      body: { items: [receivable], total: 1 },
    }));
    app.server.on(`GET ${B}/invoices/${invoiceId}`, () => ({
      status: 200,
      body: { invoice: receivable, lines: [], history: [] },
    }));
    expect(await screen.findByText('1 hóa đơn đã thanh toán trong kỳ.')).toBeVisible();
    const viewport = screen.getByRole('main');
    viewport.scrollTop = 500;
    await app.user.click(await screen.findByRole('link', { name: 'Xem hóa đơn' }));
    expect(await screen.findByRole('heading', { name: 'Hóa đơn đã thanh toán' })).toBeVisible();
    expect(screen.getByRole('main').scrollTop).toBe(0);
    expect(app.router.state.location.pathname).toBe(
      `/admin/finance/associations/${tenant}/invoices`,
    );
    const link = await screen.findByRole('link', { name: 'INV-PLATFORM' });
    expect(await screen.findByText('Biz1710')).toBeVisible();
    const query = requestTo(`${B}/invoices`).url.searchParams;
    expect(query.get('tenantId')).toBe(tenant);
    expect(query.get('payerType')).toBe('COMPANY');
    expect(query.get('status')).toBe('PAID');
    expect(query.get('paidFromDate')).toBeTruthy();
    expect(query.get('paidToDate')).toBeTruthy();
    await app.user.click(link);
    expect(await screen.findByText('Doanh nghiệp chi trả:')).toBeVisible();
    expect(await screen.findByText('Biz1710')).toBeVisible();
    expect(screen.getByText('Phí gói hội viên')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Phát hành biên nhận' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hủy hóa đơn' })).not.toBeInTheDocument();
    await app.user.click(screen.getByRole('link', { name: 'Quay lại danh sách hóa đơn' }));
    expect(await screen.findByRole('heading', { name: 'Hóa đơn đã thanh toán' })).toBeVisible();
    await app.user.click(screen.getByRole('link', { name: /Quay lại báo cáo hiệp hội/ }));
    await screen.findByText('1 hóa đơn đã thanh toán trong kỳ.');
    expect(
      screen.queryByRole('heading', { name: 'Hóa đơn đã thanh toán' }),
    ).not.toBeInTheDocument();
    expect((screen.getByLabelText('Từ ngày') as HTMLInputElement).value).toBe(
      query.get('paidFromDate'),
    );
    expect((screen.getByLabelText('Đến ngày') as HTMLInputElement).value).toBe(
      query.get('paidToDate'),
    );
  });
  it('opens a bookmarkable association invoice list with its original report period and pages', async () => {
    const app = setup(
      `/admin/finance/associations/${tenant}/invoices?fromDate=2026-09-01&toDate=2026-09-30&reportPage=3&invoicePage=2`,
    );
    await screen.findByRole('link', { name: 'INV-PLATFORM' });
    const query = requestTo(`${B}/invoices`).url.searchParams;
    expect(query.get('tenantId')).toBe(tenant);
    expect(query.get('page')).toBe('2');
    expect(query.get('status')).toBe('PAID');
    expect(query.get('paidFromDate')).toBe('2026-09-01');
    expect(query.get('paidToDate')).toBe('2026-09-30');
    expect(screen.getByRole('link', { name: /Quay lại báo cáo hiệp hội/ })).toHaveAttribute(
      'href',
      '/admin/finance/invoices?tab=associations&fromDate=2026-09-01&toDate=2026-09-30&page=3',
    );
    expect(
      app.server.callsTo('GET /billing-payment/api/admin/billing/association-revenue'),
    ).toHaveLength(0);
  });
  it('does not query invoices for an invalid association report period', async () => {
    const app = setup(
      `/admin/finance/associations/${tenant}/invoices?fromDate=2026-02-30&toDate=2026-03-01`,
    );
    await screen.findByText(/Đường dẫn hiệp hội hoặc khoảng ngày không hợp lệ/);
    expect(app.server.callsTo(`GET ${B}/invoices`)).toHaveLength(0);
  });
  it('SA can cancel its own unpaid platform invoice without entering a reason', async () => {
    const app = setup(`/admin/finance/invoices/${invoiceId}`);
    let status = 'ISSUED';
    app.server.on(`GET ${B}/invoices/${invoiceId}`, () => ({
      status: 200,
      body: {
        invoice: { ...invoice, status, paidAmount: 0, payeeType: 'PLATFORM' },
        lines: [],
        history: [],
      },
    }));
    app.server.on(`POST ${B}/invoices/${invoiceId}/void`, () => {
      status = 'VOID';
      return { status: 200, body: {} };
    });
    await app.user.click(await screen.findByRole('button', { name: 'Hủy hóa đơn' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    await app.user.click(within(dialog).getByRole('button', { name: 'Hủy hóa đơn' }));
    await waitFor(() =>
      expect(app.server.callsTo(`POST ${B}/invoices/${invoiceId}/void`)).toHaveLength(1),
    );
    const request = requestTo(`${B}/invoices/${invoiceId}/void`, 'POST');
    expect(request.url.searchParams.get('iamScopeType')).toBe('PLATFORM');
    expect(request.url.searchParams.get('tenantId')).toBe(tenant);
    expect(JSON.parse(String(request.init?.body))).toEqual({
      version: 1,
    });
    expect(await screen.findByText('Đã hủy', { selector: 'span' })).toBeVisible();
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
