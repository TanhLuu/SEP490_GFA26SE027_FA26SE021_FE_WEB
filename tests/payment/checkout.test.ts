import { beforeEach, expect, test, vi } from 'vitest';
import { resumeInvoiceCheckout } from '@/features/payment/model/invoiceCheckout';
import { membershipCheckout } from '@/features/payment/model/membershipCheckout';
import type { PaymentRequest } from '@/features/payment/model/paymentExperience';
import { AppError } from '@/core/errors';
import { createWebStore } from '@/core/storage';
const transport = vi.fn<PaymentRequest>();
const request: PaymentRequest = async <T>(path: string, options?: Parameters<PaymentRequest>[1]) =>
  (await transport(path, options)) as T;
const launch = (
  status = 'PENDING',
  payUrl = 'https://pay.payos.vn/checkout/fixture',
  paid = 0,
) => ({ intent: { paymentIntentId: 'intent-a', status, providerAmountPaid: paid }, payUrl });
const resume = () =>
  resumeInvoiceCheckout(
    'account-a',
    'company-a',
    'invoice-a',
    undefined,
    request,
    createWebStore(() => localStorage),
  );
beforeEach(() => transport.mockReset());
test('WEB-PAY-001 [N] valid checkout preserves company scope and prevents automatic POST replay', async () => {
  transport.mockResolvedValue(launch());
  expect(await resume()).toBe('https://pay.payos.vn/checkout/fixture');
  expect(transport.mock.calls[0]?.[1]).toMatchObject({
    method: 'POST',
    authenticated: true,
    replayOnUnauthorized: false,
    query: { iamScopeType: 'COMPANY', iamScopeId: 'company-a' },
  });
});
test('WEB-PAY-002 [A] interrupted checkout reuses request identity on retry', async () => {
  transport
    .mockRejectedValueOnce(new AppError({ category: 'network' }))
    .mockResolvedValueOnce(launch());
  await expect(resume()).rejects.toBeInstanceOf(AppError);
  await resume();
  const bodies = transport.mock.calls.map((call) => call[1]?.body as { clientRequestId: string });
  expect(bodies[0]?.clientRequestId).toBeTruthy();
  expect(bodies[1]?.clientRequestId).toBe(bodies[0]?.clientRequestId);
});
test('WEB-PAY-003 [A] credentials embedded in PayOS URL are rejected', async () => {
  transport.mockResolvedValue(launch('PENDING', 'https://user:pass@pay.payos.vn/a'));
  await expect(resume()).rejects.toThrow('Link thanh toán không hợp lệ');
});
test('WEB-PAY-004 [A] lookalike PayOS domain is rejected', async () => {
  transport.mockResolvedValue(launch('PENDING', 'https://payos.vn.attacker.example/a'));
  await expect(resume()).rejects.toThrow('Link thanh toán không hợp lệ');
});
test('WEB-PAY-005 [A] provider money pending reconciliation blocks further payment', async () => {
  transport.mockResolvedValue(launch('PENDING', undefined, 5000));
  await expect(resume()).rejects.toThrow('Đã ghi nhận tiền');
});
test('WEB-PAY-006 [N] confirmed successful intent clears stored attempt without reopening PayOS', async () => {
  transport.mockResolvedValue(launch('SUCCEEDED'));
  expect(await resume()).toBeNull();
  expect(localStorage.getItem('bizconnect.payment.account-a.invoice-a')).toBeNull();
});
test('WEB-PAY-007 [A] changed membership amount blocks creation of payment intent', async () => {
  transport
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce([
      {
        subscription: { subscriptionId: 'sub-a', billingInvoiceId: 'invoice-a', status: 'PENDING' },
      },
    ])
    .mockResolvedValueOnce({ status: 'ISSUED', totalAmount: 20000, paidAmount: 0 });
  await expect(
    membershipCheckout(
      'account-a',
      'company-a',
      'member-a',
      { subscriptionId: 'sub-a', invoiceId: 'invoice-a', expectedAmount: 10000 },
      request,
    ),
  ).rejects.toMatchObject({ code: 'PAYMENT_AMOUNT_CHANGED' });
  expect(transport.mock.calls.every((call) => call[1]?.method !== 'POST')).toBe(true);
});
test('WEB-PAY-008 [A] mismatched membership invoice cannot launch checkout', async () => {
  transport.mockResolvedValueOnce({}).mockResolvedValueOnce([
    {
      subscription: {
        subscriptionId: 'sub-a',
        billingInvoiceId: 'other-invoice',
        status: 'PENDING',
      },
    },
  ]);
  await expect(
    membershipCheckout(
      'account-a',
      'company-a',
      'member-a',
      { subscriptionId: 'sub-a', invoiceId: 'invoice-a' },
      request,
    ),
  ).rejects.toMatchObject({ code: 'PAYMENT_SOURCE_CHANGED' });
  expect(transport).toHaveBeenCalledTimes(2);
});
