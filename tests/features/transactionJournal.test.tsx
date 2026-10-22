import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ request: vi.fn(), tenants: vi.fn() }));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request }));
vi.mock('@/features/platform/api/platformApi', () => ({
  platformApi: { adminTenants: mock.tenants },
}));
vi.mock('@/features/directory/components/DisplayNames', () => ({
  EntityName: () => <>Hiệp hội kiểm thử</>,
}));
import { PaymentAdministrationPage } from '@/features/payment/pages/PaymentAdministrationPages';

const journalRow = {
  paymentTransactionId: 'tx',
  invoiceId: 'invoice',
  invoiceNumber: 'HD-001',
  tenantId: 'tenant',
  sourceType: 'MEMBERSHIP_FEE',
  transactionType: 'PAYMENT',
  status: 'PENDING',
  amount: 100000,
  occurredAt: '2026-10-01T03:00:00Z',
  verifiedAt: null,
  createdAt: '2026-10-01T03:00:00Z',
};
beforeEach(() => {
  mock.request.mockResolvedValue({ items: [journalRow], pageNumber: 1, pageSize: 20, total: 21 });
  mock.tenants.mockResolvedValue({
    items: [{ tenantId: 'tenant', legalName: 'Hiệp hội kiểm thử' }],
    totalPages: 1,
  });
});
afterEach(() => vi.resetAllMocks());
function mount() {
  return render(
    <MemoryRouter>
      <PaymentAdministrationPage />
    </MemoryRouter>,
  );
}

it('loads the SA global journal without tenant scope or a cancelled reconciliation action', async () => {
  mount();
  await screen.findByText('HD-001');
  expect(mock.request.mock.calls[0]?.[0]).toBe('/billing-payment/api/admin/billing/transactions');
  expect(mock.request.mock.calls[0]?.[1].query).toEqual({ page: 1, pageSize: 20 });
  expect(screen.getByText('Chưa xác minh')).toBeInTheDocument();
  expect(screen.queryByText('Đối soát PayOS')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Đồng bộ lại' })).not.toBeInTheDocument();
});

it('pages server results and applies all filters with a page reset', async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByText('HD-001');
  await user.click(screen.getByRole('button', { name: 'Sau' }));
  await waitFor(() => expect(mock.request.mock.calls.at(-1)?.[1].query.page).toBe(2));
  await user.selectOptions(screen.getByLabelText('Hiệp hội'), 'tenant');
  await user.selectOptions(screen.getByLabelText('Loại khoản thu'), 'MEMBERSHIP_FEE');
  await user.selectOptions(screen.getByLabelText('Trạng thái'), 'PENDING');
  await user.type(screen.getByLabelText('Từ ngày'), '2026-10-01');
  await user.type(screen.getByLabelText('Đến hết ngày'), '2026-10-02');
  await user.click(screen.getByRole('button', { name: 'Áp dụng bộ lọc' }));
  await waitFor(() =>
    expect(mock.request.mock.calls.at(-1)?.[1].query).toMatchObject({
      page: 1,
      pageSize: 20,
      tenantId: 'tenant',
      sourceType: 'MEMBERSHIP_FEE',
      status: 'PENDING',
      from: new Date('2026-10-01T00:00:00').toISOString(),
      to: new Date('2026-10-03T00:00:00').toISOString(),
    }),
  );
});

it('rejects an excessive date range before issuing a report request', async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByText('HD-001');
  await user.type(screen.getByLabelText('Từ ngày'), '2024-01-01');
  await user.type(screen.getByLabelText('Đến hết ngày'), '2026-10-01');
  await user.click(screen.getByRole('button', { name: 'Áp dụng bộ lọc' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('tối đa 366 ngày');
  expect(mock.request).toHaveBeenCalledTimes(1);
});
