import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  billingPath: (path: string) => `/billing-payment${path}`,
}));
import { EventFeePanel, EventFeePayment } from '@/features/event/components/EventFee';

afterEach(() => {
  mock.request.mockReset();
  window.localStorage.clear();
});

it('requires a fee for a paid event and replaces a fee in effect by closing it first', async () => {
  const user = userEvent.setup();
  mock.request
    .mockResolvedValueOnce({ items: [], total: 0 })
    .mockResolvedValueOnce({ chargeRuleId: 'r1' })
    .mockResolvedValueOnce({
      items: [
        {
          chargeRuleId: 'r1',
          amount: 150000,
          effectiveFrom: '2020-01-01T00:00:00Z',
          effectiveTo: null,
          status: 'ACTIVE',
        },
      ],
      total: 1,
    })
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce({ chargeRuleId: 'r2' })
    .mockResolvedValue({ items: [], total: 0 });
  render(<EventFeePanel tenantId="t" eventId="e" canManage />);
  await screen.findByText(/Chưa có phí tham dự/);
  expect(mock.request.mock.calls[0]?.[1].query).toMatchObject({
    tenantId: 't',
    chargeType: 'EVENT_FEE',
    sourceRefId: 'e',
    iamScopeType: 'TENANT',
    iamScopeId: 't',
  });
  await user.type(screen.getByLabelText('Phí tham dự (VND)'), '150.000');
  await user.click(screen.getByRole('button', { name: 'Đặt phí' }));
  await screen.findByText(/150/);
  expect(mock.request.mock.calls[1]?.[1].body).toMatchObject({
    tenantId: 't',
    chargeType: 'EVENT_FEE',
    sourceRefId: 'e',
    amount: 150000,
    billingCycle: 'ONE_TIME',
  });
  await user.type(screen.getByLabelText('Phí mới (VND)'), '200000');
  await user.click(screen.getByRole('button', { name: 'Đổi phí' }));
  await waitFor(() => expect(mock.request.mock.calls.length).toBeGreaterThanOrEqual(5));
  expect(mock.request.mock.calls[3]?.[0]).toBe(
    '/billing-payment/api/billing/charge-rules/r1/deactivate',
  );
  expect(mock.request.mock.calls[4]?.[1].body).toMatchObject({ amount: 200000 });
});

it('revalidates the same checkout when reopened and reports success after a check', async () => {
  const user = userEvent.setup();
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const onPaid = vi.fn();
  mock.request
    .mockResolvedValueOnce({
      intent: { paymentIntentId: 'pi', status: 'PENDING' },
      payUrl: 'https://pay.payos.vn/x',
    })
    .mockResolvedValueOnce({
      intent: { paymentIntentId: 'pi', status: 'PENDING' },
      payUrl: 'https://pay.payos.vn/x',
    })
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce({ intent: { status: 'SUCCEEDED' } });
  render(<EventFeePayment accountId="a" companyId="c" invoiceId="inv" onPaid={onPaid} />);
  await user.click(screen.getByRole('button', { name: 'Thanh toán phí tham dự' }));
  await screen.findByRole('button', { name: 'Mở lại trang thanh toán' });
  expect(open).toHaveBeenCalledWith('https://pay.payos.vn/x', '_blank', 'noopener,noreferrer');
  await user.click(screen.getByRole('button', { name: 'Mở lại trang thanh toán' }));
  const [first] = mock.request.mock.calls;
  expect(first?.[0]).toBe('/billing-payment/api/billing/invoices/inv/payment-intents');
  expect(first?.[1].query).toEqual({ iamScopeType: 'COMPANY', iamScopeId: 'c' });
  expect(mock.request).toHaveBeenCalledTimes(2);
  expect(mock.request.mock.calls[1]?.[1].body.clientRequestId).toBe(
    first?.[1].body.clientRequestId,
  );
  expect(open).toHaveBeenCalledTimes(2);
  await user.click(screen.getByRole('button', { name: /kiểm tra lại/ }));
  await screen.findByText(/Đã thanh toán/);
  expect(onPaid).toHaveBeenCalledOnce();
  open.mockRestore();
});
