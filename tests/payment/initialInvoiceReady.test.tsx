import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, expect, test, vi, type MockInstance } from 'vitest';
import { AppError } from '@/core/errors';
import { platformApi, type BillingInvoiceDetail } from '@/features/platform';
import { RegistrationPaymentPage } from '@/features/associationOnboarding/pages/RegistrationPaymentPage';

vi.mock('@/features/payment', () => ({
  usePlatformPayout: () => ({
    status: 'success',
    data: { available: true, providerCode: 'PAYOS' },
  }),
  PlatformPayoutInfo: () => null,
  PayOsFacts: () => null,
  usePaymentAutoRefresh: () => undefined,
}));

const detail: BillingInvoiceDetail = {
  invoice: {
    invoiceId: 'invoice-a',
    invoiceNumber: 'INV-FIRST-001',
    tenantId: 'tenant-a',
    sourceType: 'PLATFORM_SUBSCRIPTION',
    sourceId: 'subscription-a',
    payerType: 'TENANT',
    payerId: 'tenant-a',
    payeeType: 'PLATFORM',
    payeeId: null,
    description: 'Initial plan',
    priceSourceType: 'PLAN_VERSION',
    priceSourceId: 'version-a',
    subtotal: 100000,
    totalAmount: 100000,
    paidAmount: 0,
    status: 'ISSUED',
    issuedAt: null,
    dueAt: null,
    version: 1,
  },
  history: [],
};
const unavailable = () => new AppError({ status: 503, category: 'server' });
let invoice: MockInstance<typeof platformApi.initialInvoice>;
let create: MockInstance<typeof platformApi.startInitialPayment>;
let refresh: MockInstance<typeof platformApi.refreshInitialPayment>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(platformApi, 'getMyRegistration').mockResolvedValue({
    associationRegistrationId: 'registration-a',
    status: 'ESTABLISHED',
    requestedPlanVersion: { planVersionId: 'version-a' },
  } as Awaited<ReturnType<typeof platformApi.getMyRegistration>>);
  invoice = vi.spyOn(platformApi, 'initialInvoice');
  create = vi.spyOn(platformApi, 'startInitialPayment');
  refresh = vi.spyOn(platformApi, 'refreshInitialPayment');
});
afterEach(() => vi.useRealTimers());

async function open(query = '') {
  const view = render(
    <MemoryRouter initialEntries={[`/association-registration/registration-a/payment${query}`]}>
      <Routes>
        <Route
          path="/association-registration/:registrationId/payment"
          element={<RegistrationPaymentPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  return view;
}

test('waits through invoice creation and shows payment facts without reload or any payment POST', async () => {
  invoice.mockRejectedValueOnce(unavailable()).mockResolvedValue(detail);
  await open();
  expect(screen.getByText('Đang chuẩn bị hóa đơn…')).toBeInTheDocument();
  expect(screen.queryByText(/Chưa tải được hóa đơn kỳ đầu/)).not.toBeInTheDocument();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(screen.getByText('Số hóa đơn INV-FIRST-001')).toBeInTheDocument();
  expect(invoice).toHaveBeenCalledTimes(2);
  expect(create).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60000);
  });
  expect(invoice).toHaveBeenCalledTimes(2);
});

test.each([
  [401, 'unauthorized'],
  [403, 'forbidden'],
  [404, 'not_found'],
  [409, 'conflict'],
  [500, 'server'],
] as const)(
  'HTTP %s is displayed immediately without automatic retry',
  async (status, category) => {
    invoice.mockRejectedValue(new AppError({ status, category }));
    await open();
    expect(screen.queryByText('Đang chuẩn bị hóa đơn…')).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });
    expect(invoice).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
  },
);

test('persistent unavailability stops after 12 reads and manual retry starts a new check', async () => {
  invoice.mockRejectedValue(unavailable());
  await open();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(120000);
  });
  expect(invoice).toHaveBeenCalledTimes(12);
  expect(
    screen.getByText(/Chưa tải được hóa đơn kỳ đầu sau khi tự kiểm tra lại/),
  ).toBeInTheDocument();
  invoice.mockResolvedValue(detail);
  fireEvent.click(screen.getByRole('button', { name: /Thử lại/ }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByText('Số hóa đơn INV-FIRST-001')).toBeInTheDocument();
  expect(create).not.toHaveBeenCalled();
});

test('leaving cancels pending invoice reads', async () => {
  invoice.mockRejectedValue(unavailable());
  const view = await open();
  const signal = invoice.mock.calls[0]?.[1];
  view.unmount();
  expect(signal?.aborted).toBe(true);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60000);
  });
  expect(invoice).toHaveBeenCalledTimes(1);
});

test('returning from PayOS never automatically retries a failed refresh POST', async () => {
  invoice.mockResolvedValue(detail);
  refresh.mockRejectedValue(unavailable());
  await open('?paymentIntentId=intent-a');
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60000);
  });
  expect(invoice).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(create).not.toHaveBeenCalled();
});

test('an invoice already available appears immediately without an artificial wait', async () => {
  invoice.mockResolvedValue(detail);
  await open();
  expect(screen.getByText('Số hóa đơn INV-FIRST-001')).toBeInTheDocument();
  expect(invoice).toHaveBeenCalledTimes(1);
  expect(create).not.toHaveBeenCalled();
});
