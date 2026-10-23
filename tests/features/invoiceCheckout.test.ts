import { expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { resumeInvoiceCheckout } from '@/features/payment/model/invoiceCheckout';

const launch = {
  intent: { paymentIntentId: 'intent', clientRequestId: 'server-request', status: 'PENDING' },
  payUrl: 'https://pay.payos.vn/web/checkout',
};

it('resumes the selected invoice after a network failure using the saved request and backend identity', async () => {
  const storage = createMemoryStore();
  const request = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValue(launch);
  const resume = () =>
    resumeInvoiceCheckout('account', 'company', 'invoice', undefined, request, storage);
  await expect(resume()).rejects.toThrow('network');
  const key = 'bizconnect.payment.account.invoice';
  const original = JSON.parse(storage.get(key) ?? 'null');
  await expect(resume()).resolves.toBe(launch.payUrl);
  expect(request.mock.calls[1]).toEqual([
    '/billing-payment/api/billing/invoices/invoice/payment-intents',
    expect.objectContaining({
      method: 'POST',
      authenticated: true,
      replayOnUnauthorized: false,
      query: { iamScopeType: 'COMPANY', iamScopeId: 'company' },
      body: {
        clientRequestId: original.clientRequestId,
        returnOrigin: window.location.origin,
        returnPath: '/business/payments',
      },
    }),
  ]);
  await resume();
  expect(request.mock.calls[2]?.[1]?.body.clientRequestId).toBe('server-request');
  expect(JSON.parse(storage.get(key) ?? 'null')).toMatchObject({
    clientRequestId: 'server-request',
    paymentIntentId: 'intent',
  });
  expect(storage.get(key)).not.toContain('https:');
});

it.each([
  'https://evil.test/pay',
  'http://pay.payos.vn/web/pay',
  'https://payos.vn.evil.test/pay',
  'https://user@pay.payos.vn/web/pay',
])('does not open an untrusted checkout URL: %s', async (payUrl) => {
  const request = vi.fn().mockResolvedValue({ ...launch, payUrl });
  await expect(
    resumeInvoiceCheckout('account', 'company', 'invoice', undefined, request, createMemoryStore()),
  ).rejects.toThrow('Link thanh toán không hợp lệ');
});

it('keeps a collected attempt for reconciliation and does not reopen its checkout', async () => {
  const storage = createMemoryStore();
  const request = vi.fn().mockResolvedValue({
    ...launch,
    intent: { ...launch.intent, status: 'CANCELLED', providerAmountPaid: 1000 },
  });
  await expect(
    resumeInvoiceCheckout('account', 'company', 'invoice', undefined, request, storage),
  ).rejects.toThrow('Đã ghi nhận tiền');
  expect(storage.get('bizconnect.payment.account.invoice')).toContain('intent');
});

it.each(['SUCCEEDED', 'CANCELLED', 'EXPIRED'])(
  'refreshes the invoice instead of opening checkout for a finished attempt: %s',
  async (status) => {
    const storage = createMemoryStore();
    const request = vi.fn().mockResolvedValue({ ...launch, intent: { ...launch.intent, status } });
    await expect(
      resumeInvoiceCheckout('account', 'company', 'invoice', undefined, request, storage),
    ).resolves.toBeNull();
    expect(storage.get('bizconnect.payment.account.invoice')).toBeNull();
  },
);
