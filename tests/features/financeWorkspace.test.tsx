import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp, persistedSession } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { createMemoryStore } from '@/core/storage';
import {
  FINANCE_API,
  type FinanceInvoice,
  type FinanceInvoiceDetail,
  type FinanceInvoicePage,
} from '@/features/financeOperations/model/financeContracts';

const id = '33333333-3333-4333-8333-333333333333';
const tenant = '22222222-2222-4222-8222-222222222222';
const intent = '44444444-4444-4444-8444-444444444444';
const transaction = '55555555-5555-4555-8555-555555555555';
const now = '2026-10-25T08:00:00Z';
function invoice(): FinanceInvoice {
  return {
    invoiceId: id,
    invoiceNumber: 'INV-UNIFIED',
    tenantId: tenant,
    sourceType: 'PLATFORM_SUBSCRIPTION',
    sourceId: id,
    payerType: 'TENANT',
    payerId: tenant,
    payeeType: 'PLATFORM',
    payeeId: null,
    subtotal: 1000000,
    totalAmount: 1000000,
    paidAmount: 0,
    status: 'ISSUED',
    issuedAt: now,
    dueAt: now,
    paidAt: null,
    version: 1,
    discountAmount: 0,
    discountDescription: null,
  };
}
function list(): FinanceInvoicePage {
  return {
    items: [
      {
        invoice: invoice(),
        createdAt: now,
        remainingAmount: 1000000,
        attemptCount: 1,
        verifiedTransactionCount: 0,
        latestAttemptStatus: 'PENDING',
        canCancel: true,
      },
    ],
    pageNumber: 1,
    pageSize: 20,
    total: 1,
    summary: {
      invoiceCount: 1,
      unpaidInvoiceCount: 1,
      paidInvoiceCount: 0,
      remainingAmount: 1000000,
      platformReceivedAmount: 0,
      associationReceivedAmount: 0,
    },
    unlinkedTransactions: { items: [], pageNumber: 1, pageSize: 20, total: 0 },
  };
}
function detail(paid = false): FinanceInvoiceDetail {
  return {
    invoice: {
      invoice: { ...invoice(), paidAmount: paid ? 1000000 : 0, status: paid ? 'PAID' : 'ISSUED' },
      lines: [],
      history: [],
    },
    createdAt: now,
    remainingAmount: paid ? 0 : 1000000,
    canCancel: false,
    attempts: {
      items: [
        {
          attempt: {
            paymentIntentId: intent,
            amount: 1000000,
            status: paid ? 'SUCCEEDED' : 'PENDING',
            provider: 'PAYOS',
            providerReference: '123456',
            createdAt: now,
            updatedAt: now,
            paidAt: paid ? now : null,
            providerStatus: 'PAID',
            providerAmountPaid: 1000000,
            expiresAt: null,
            providerSyncedAt: now,
          },
          canRefresh: !paid,
        },
      ],
      pageNumber: 1,
      pageSize: 20,
      total: 1,
    },
    transactions: {
      items: paid
        ? [
            {
              paymentTransactionId: transaction,
              paymentIntentId: intent,
              providerTransactionId: 'BANK-UNIFIED-1',
              transactionType: 'PAYMENT',
              status: 'SUCCEEDED',
              amount: 1000000,
              occurredAt: now,
              verifiedAt: now,
              createdAt: now,
            },
          ]
        : [],
      pageNumber: 1,
      pageSize: 20,
      total: paid ? 1 : 0,
    },
    receipts: paid
      ? [
          {
            receiptId: id,
            invoiceId: id,
            paymentTransactionId: transaction,
            receiptNumber: 'RC-UNIFIED',
            issuedAt: now,
            objectKey: null,
          },
        ]
      : [],
  };
}
function setup(path = '/admin/finance/invoices') {
  let paid = false;
  const server = installIamServer({
    ...signedInHandlers({ roles: ['SUPER_ADMIN'] }),
    [`GET ${FINANCE_API}`]: () => ({ status: 200, body: list() }),
    [`GET ${FINANCE_API}/${id}`]: () => ({ status: 200, body: detail(paid) }),
    'GET /platform-tenant/api/admin/tenants': () => ({
      status: 200,
      body: { items: [], totalPages: 0 },
    }),
    [`POST /billing-payment/api/billing/payment-intents/${intent}/refresh`]: () => {
      paid = true;
      return { status: 200, body: {} };
    },
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return {
    ...renderApp(path, {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'SUPER_ADMIN',
        scopeType: 'PLATFORM',
        scopeId: null,
      },
    }),
    server,
  };
}

it('replaces the separate journal with an invoice-centred list, keeping unpaid invoices and one finance navigation entry', async () => {
  const { server, user } = setup();
  const table = await screen.findByRole('table', { name: 'Hóa đơn và thanh toán' });
  expect(within(table).getByText('INV-UNIFIED')).toBeInTheDocument();
  expect(within(table).getByText('1 lần thanh toán · 0 giao dịch xác minh')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Nhật ký giao dịch' })).not.toBeInTheDocument();
  expect(server.callsTo('GET /billing-payment/api/admin/billing/transactions')).toHaveLength(0);
  await user.click(screen.getByRole('link', { name: 'Xem chi tiết INV-UNIFIED' }));
  await screen.findByRole('heading', { name: 'Hóa đơn INV-UNIFIED' });
  expect(server.callsTo(`GET ${FINANCE_API}/${id}`)).toHaveLength(1);
});

it('redirects the old journal URL to the unified workspace', async () => {
  const { router } = setup('/admin/finance/transactions');
  await screen.findByRole('table', { name: 'Hóa đơn và thanh toán' });
  expect(router.state.location.pathname).toBe('/admin/finance/invoices');
});

it('filters invoices through the new backend and preserves filters when returning from detail', async () => {
  const { user, server, router } = setup();
  await screen.findByRole('table', { name: 'Hóa đơn và thanh toán' });
  await user.selectOptions(screen.getByLabelText('Trạng thái hóa đơn'), 'ISSUED');
  await user.type(screen.getByLabelText('Mã hóa đơn / đơn PayOS / giao dịch'), 'INV-UNIFIED');
  await user.click(screen.getByRole('button', { name: 'Áp dụng' }));
  await waitFor(() =>
    expect(server.callsTo(`GET ${FINANCE_API}`).at(-1)?.query.get('status')).toBe('ISSUED'),
  );
  await user.click(await screen.findByRole('link', { name: 'Xem chi tiết INV-UNIFIED' }));
  await user.click(await screen.findByRole('link', { name: /Quay lại danh sách hóa đơn/ }));
  expect(router.state.location.search).toContain('status=ISSUED');
  expect(router.state.location.search).toContain('search=INV-UNIFIED');
});

it('does not treat PayOS PAID as invoice payment, never refreshes on opening, and explicitly reconciles into transactions and receipts', async () => {
  const { server, user } = setup(`/admin/finance/invoices/${id}`);
  await screen.findByRole('heading', { name: 'Hóa đơn INV-UNIFIED' });
  expect(
    screen.getByText(/PayOS ghi nhận có tiền nhưng hệ thống chưa xác minh hoàn tất/),
  ).toBeInTheDocument();
  expect(screen.getByText('Chờ thanh toán')).toBeInTheDocument();
  expect(screen.getByText('Chưa có giao dịch được ghi nhận')).toBeInTheDocument();
  expect(
    server.requests.filter((r) => r.method === 'POST' && r.path.startsWith('/billing-payment/')),
  ).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Đối soát PayOS' }));
  await screen.findByRole('table', { name: 'Giao dịch của hóa đơn' });
  expect(
    within(screen.getByRole('table', { name: 'Giao dịch của hóa đơn' })).getByText(
      'BANK-UNIFIED-1',
    ),
  ).toBeInTheDocument();
  expect(screen.getByText('RC-UNIFIED')).toBeInTheDocument();
  expect(
    server.callsTo(`POST /billing-payment/api/billing/payment-intents/${intent}/refresh`),
  ).toHaveLength(1);
  expect(
    server.callsTo(`GET /billing-payment/api/billing/invoices/${id}/transactions`),
  ).toHaveLength(0);
});

it('retains unlinked historical payments as a separate visible exception without pretending they have an invoice', async () => {
  const { server, router } = setup('/admin');
  const data = list();
  data.unlinkedTransactions = {
    items: [
      {
        paymentTransactionId: transaction,
        paymentIntentId: null,
        providerTransactionId: 'BANK-ORPHAN',
        transactionType: 'PAYMENT',
        status: 'SUCCEEDED',
        amount: 50000,
        occurredAt: now,
        verifiedAt: now,
        createdAt: now,
      },
    ],
    pageNumber: 1,
    pageSize: 20,
    total: 1,
  };
  server.on(`GET ${FINANCE_API}`, () => ({ status: 200, body: data }));
  await act(() => router.navigate('/admin/finance/invoices'));
  const table = await screen.findByRole('table', { name: 'Giao dịch chưa liên kết' });
  expect(within(table).getByText('BANK-ORPHAN')).toBeInTheDocument();
  expect(within(table).queryByRole('link')).not.toBeInTheDocument();
});

it('paginates attempts on the composite API and never shows a tenant cancellation action from invoice status alone', async () => {
  const { server, router, user } = setup('/admin');
  server.on(`GET ${FINANCE_API}/${id}`, (request) => {
    const data = detail();
    data.invoice.invoice = {
      ...data.invoice.invoice,
      sourceType: 'MEMBERSHIP_FEE',
      payeeType: 'TENANT',
      payeeId: tenant,
    };
    data.attempts.total = 21;
    data.attempts.pageNumber = Number(request.query.get('attemptPage') ?? 1);
    return { status: 200, body: data };
  });
  await act(() => router.navigate(`/admin/finance/invoices/${id}`));
  await screen.findByRole('heading', { name: 'Hóa đơn INV-UNIFIED' });
  expect(screen.queryByRole('button', { name: 'Hủy hóa đơn' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Trang sau' }));
  await waitFor(() =>
    expect(server.callsTo(`GET ${FINANCE_API}/${id}`).at(-1)?.query.get('attemptPage')).toBe('2'),
  );
});
