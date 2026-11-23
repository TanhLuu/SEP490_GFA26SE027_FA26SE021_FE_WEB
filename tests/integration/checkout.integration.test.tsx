import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AuthSessionProvider } from '@/core/auth';
import { registerAuthBridge } from '@/core/api';
import { authApi } from '@/features/auth/api/authApi';
import { ContinueInvoicePayment } from '@/features/payment/components/ContinueInvoicePayment';
import { HttpGateway } from './httpGateway';
import { accountReplies, session, tokenPair } from './sessionFixtures';

let gateway: HttpGateway;
const path =
  '/billing-payment/api/billing/invoices/invoice-a/payment-intents?iamScopeType=COMPANY&iamScopeId=company-a';
beforeEach(() => {
  gateway = new HttpGateway();
});
afterEach(() => {
  gateway.assertDone();
  registerAuthBridge(null);
  vi.unstubAllGlobals();
});
async function mount() {
  gateway.reply('POST', '/iam/api/auth/login', tokenPair());
  accountReplies(gateway);
  const current = session();
  await current.bootstrap();
  const outcome = await authApi.login({
    email: 'owner@example.com',
    password: 'integration-password',
  });
  if (outcome.kind !== 'session') throw new Error('Expected session');
  await current.establish(outcome.pair);
  render(
    <AuthSessionProvider session={current}>
      <ContinueInvoicePayment
        invoiceId="invoice-a"
        companyId="company-a"
        disabled={false}
        onUpdated={() => {}}
      />
    </AuthSessionProvider>,
  );
  return userEvent.setup();
}

test('WEB-INT-PAY-001 HTTP interruption retains the request ID; confirmed success on retry clears it and updates UI', async () => {
  const user = await mount();
  gateway.expect('POST', path, () => {
    throw new TypeError('Simulated lost connection');
  });
  gateway.reply('POST', path, {
    intent: { paymentIntentId: 'intent-a', status: 'SUCCEEDED' },
    payUrl: null,
  });
  await user.click(screen.getByRole('button', { name: 'Tiếp tục thanh toán' }));
  await screen.findByRole('alert');
  const saved = localStorage.getItem('bizconnect.payment.account-a.invoice-a');
  expect(saved).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Tiếp tục thanh toán' }));
  expect(await screen.findByText(/Trạng thái thanh toán đã thay đổi/)).toBeVisible();
  const posts = gateway.requests.filter(
    (r) => r.method === 'POST' && r.target.startsWith('/billing-payment/'),
  );
  expect(posts).toHaveLength(2);
  expect(posts[0]?.body).toMatchObject({
    clientRequestId: expect.any(String),
    returnPath: '/business/payments',
  });
  expect(posts[1]?.body).toEqual(posts[0]?.body);
  expect(posts.every((r) => r.headers.get('Authorization') === 'Bearer access-a')).toBe(true);
  expect(localStorage.getItem('bizconnect.payment.account-a.invoice-a')).toBeNull();
});

test('WEB-INT-PAY-002 session challenge rotates tokens but never automatically replays the checkout POST', async () => {
  const user = await mount();
  gateway.reply('POST', path, { code: 'UNAUTHORIZED' }, 401);
  gateway.reply('POST', '/iam/api/auth/refresh', tokenPair('b'));
  await user.click(screen.getByRole('button', { name: 'Tiếp tục thanh toán' }));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(gateway.requests.filter((r) => r.target.startsWith('/billing-payment/'))).toHaveLength(1);
  expect(sessionStorage.getItem('bizconnect.iam.session')).toContain('refresh-b');
  expect(localStorage.getItem('bizconnect.payment.account-a.invoice-a')).toBeTruthy();
});

test('WEB-INT-PAY-003 provider funds awaiting reconciliation show feedback and retain the pending attempt', async () => {
  const user = await mount();
  gateway.reply('POST', path, {
    intent: { paymentIntentId: 'intent-a', status: 'PENDING', providerAmountPaid: 1000 },
    payUrl: 'https://pay.payos.vn/checkout/test',
  });
  await user.click(screen.getByRole('button', { name: 'Tiếp tục thanh toán' }));
  expect(await screen.findByRole('alert')).toHaveAttribute('data-tone', 'danger');
  expect(localStorage.getItem('bizconnect.payment.account-a.invoice-a')).toContain('intent-a');
});
