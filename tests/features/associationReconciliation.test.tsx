import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request }));
vi.mock('@/core/auth', () => ({
  useAuth: () => ({ accessContext: { status: 'resolved', scopeId: 'own-tenant' } }),
}));
import { AssociationReconciliationPage } from '@/features/payment/pages/AssociationReconciliationPage';
const row = {
  invoiceId: 'invoice',
  invoiceNumber: 'HD-001',
  tenantId: 'own-tenant',
  sourceType: 'MEMBERSHIP_FEE',
  status: 'ISSUED',
  totalAmount: 100000,
  paidAmount: 0,
  allocatedAmount: 0,
  knownProviderAmountPaid: 100000,
  providerSnapshotComplete: true,
  payOsAttempts: [
    {
      createdAt: '2026-10-22T03:00:00Z',
      status: 'PENDING',
      providerStatus: 'PAID',
      providerAmountPaid: 100000,
      providerSyncedAt: '2026-10-22T03:01:00Z',
    },
  ],
  differences: ['PROVIDER_AMOUNT_MISMATCH'],
  assessment: 'DISCREPANCY',
};
afterEach(() => vi.resetAllMocks());
function mount() {
  render(
    <MemoryRouter>
      <AssociationReconciliationPage />
    </MemoryRouter>,
  );
}

it('compares invoice and provider evidence using only the verified association', async () => {
  mock.request.mockResolvedValue({ items: [row], total: 1 });
  mount();
  await screen.findByText('Có chênh lệch');
  expect(screen.getByText('Số tiền PayOS khác số tiền đã phân bổ.')).toBeInTheDocument();
  expect(screen.getByText('HD-001')).toBeInTheDocument();
  expect(mock.request.mock.calls[0]).toMatchObject([
    '/billing-payment/api/billing/reconciliation',
    { query: { tenantId: 'own-tenant', page: 1, pageSize: 20 } },
  ]);
});
it('synchronizes the invoice with tenant scope and reloads the provider result', async () => {
  mock.request
    .mockResolvedValueOnce({ items: [row], total: 1 })
    .mockResolvedValueOnce({})
    .mockResolvedValue({ items: [{ ...row, differences: [], assessment: 'MATCHED' }], total: 1 });
  const user = userEvent.setup();
  mount();
  await screen.findByText('Có chênh lệch');
  await user.click(screen.getByRole('button', { name: 'Đồng bộ lại' }));
  expect(await screen.findByText('Dữ liệu khớp')).toBeInTheDocument();
  expect(mock.request.mock.calls[1]).toMatchObject([
    '/billing-payment/api/billing/reconciliation/invoice/synchronize',
    { method: 'POST', query: { tenantId: 'own-tenant' }, replayOnUnauthorized: false },
  ]);
  await waitFor(() => expect(mock.request).toHaveBeenCalledTimes(3));
});
it('does not call missing provider evidence a match and disables sync with no attempt', async () => {
  mock.request.mockResolvedValue({
    items: [
      {
        ...row,
        payOsAttempts: [],
        differences: [],
        assessment: 'NOT_CHECKED',
        providerSnapshotComplete: false,
      },
    ],
    total: 1,
  });
  mount();
  await screen.findByText('Chưa đủ dữ liệu');
  expect(screen.getByRole('button', { name: 'Đồng bộ lại' })).toBeDisabled();
  expect(screen.queryByText('Dữ liệu khớp')).not.toBeInTheDocument();
});
