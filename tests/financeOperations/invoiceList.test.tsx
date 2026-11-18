import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { FinanceInvoicesPage } from '@/features/financeOperations/pages/FinanceInvoicesPage';

const mocks = vi.hoisted(() => ({ invoices: vi.fn(), refresh: null as (() => void) | null }));
vi.mock('@/features/platform', async (original) => ({
  ...(await original<typeof import('@/features/platform')>()),
  platformApi: {
    adminTenants: async () => ({
      items: [{ tenantId: 'tenant-1', legalName: 'Hiệp hội Hòa Bình' }],
      totalPages: 1,
    }),
  },
}));
vi.mock('@/features/payment', async (original) => ({
  ...(await original<typeof import('@/features/payment')>()),
  financeApi: { invoices: mocks.invoices },
  usePaymentAutoRefresh: (reload: () => void) => {
    mocks.refresh = reload;
  },
}));

const invoice = {
  invoiceId: 'invoice-1',
  invoiceNumber: 'INV-1',
  tenantId: 'tenant-1',
  sourceType: 'PLATFORM_SUBSCRIPTION',
  payerType: 'TENANT',
  payerId: 'tenant-1',
  payeeType: 'PLATFORM',
  payeeId: null,
  totalAmount: 1000,
  paidAmount: 0,
  status: 'ISSUED',
  description: 'Gói Cơ bản - chu kỳ tháng',
  dueAt: '2026-10-17T00:00:00Z',
};
function Location() {
  const location = useLocation();
  return <output aria-label="Location">{location.pathname + location.search}</output>;
}

test('SA invoice rows open from the amount and retain list filters in the detail URL', async () => {
  mocks.invoices.mockResolvedValue(page);
  render(
    <MemoryRouter initialEntries={['/admin/finance/invoices?status=ISSUED&page=3']}>
      <FinanceInvoicesPage />
      <Location />
    </MemoryRouter>,
  );
  await screen.findByRole('link', { name: 'INV-1' });
  const table = screen.getByRole('table', { name: 'Hóa đơn gói nền tảng' });
  const destination = within(table).getByRole('link', { name: 'INV-1' }).getAttribute('href');
  await userEvent.click(within(table).getByRole('cell', { name: '1.000' }));
  expect(screen.getByLabelText('Location')).toHaveTextContent(destination ?? 'missing');
  expect(screen.getByLabelText('Location')).toHaveTextContent('page=3');
});
const page = {
  items: [invoice],
  total: 1,
  pageNumber: 1,
  pageSize: 20,
  unlinkedTransactions: { items: [], total: 0, pageNumber: 1, pageSize: 20 },
  summary: {
    invoiceCount: 1,
    unpaidInvoiceCount: 1,
    paidInvoiceCount: 0,
    remainingAmount: 1000,
    platformReceivedAmount: 0,
    associationReceivedAmount: 0,
  },
};
beforeEach(() => {
  mocks.invoices.mockReset().mockResolvedValue(page);
  mocks.refresh = null;
});
async function mount() {
  render(
    <MemoryRouter initialEntries={['/admin/finance/invoices']}>
      <FinanceInvoicesPage />
    </MemoryRouter>,
  );
  await screen.findByRole('link', { name: 'INV-1' });
}

test('lists platform invoices with one combined search and no association dropdown', async () => {
  await mount();
  expect(screen.queryByRole('combobox', { name: 'Hiệp hội' })).not.toBeInTheDocument();
  expect(screen.getByRole('searchbox')).toHaveAttribute(
    'placeholder',
    expect.stringContaining('Tên hiệp hội'),
  );
  expect(screen.getByText('Gói Cơ bản - chu kỳ tháng')).toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: 'Loại khoản thu' })).not.toBeInTheDocument();
  expect(mocks.invoices).toHaveBeenCalledWith(
    expect.objectContaining({ iamScopeType: 'PLATFORM', page: 1, pageSize: 20 }),
    expect.anything(),
  );
});

test('searching an association name sends matching IDs with the text to Billing', async () => {
  await mount();
  await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm hóa đơn' }), 'hoa binh');
  await userEvent.click(screen.getByRole('button', { name: 'Tìm' }));
  await waitFor(() =>
    expect(mocks.invoices).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'hoa binh', searchTenantIds: 'tenant-1', page: 1 }),
      expect.anything(),
    ),
  );
});

test('typing a search requests nothing until it is submitted', async () => {
  await mount();
  const requests = mocks.invoices.mock.calls.length;
  await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm hóa đơn' }), 'INV-9');
  expect(mocks.invoices).toHaveBeenCalledTimes(requests);
  await userEvent.click(screen.getByRole('button', { name: 'Tìm' }));
  await waitFor(() =>
    expect(mocks.invoices).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'INV-9' }),
      expect.anything(),
    ),
  );
});

test('a status choice applies at once and can be cleared', async () => {
  await mount();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Trạng thái' }), 'PAID');
  await waitFor(() =>
    expect(mocks.invoices).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'PAID' }),
      expect.anything(),
    ),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Xóa lọc' }));
  await waitFor(() =>
    expect(mocks.invoices).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: undefined }),
      expect.anything(),
    ),
  );
});

test('a refresh with the same invoices keeps the rendered rows', async () => {
  await mount();
  const link = screen.getByRole('link', { name: 'INV-1' });
  await act(async () => {
    mocks.refresh?.();
  });
  await waitFor(() => expect(mocks.invoices.mock.calls.length).toBeGreaterThan(1));
  expect(screen.getByRole('link', { name: 'INV-1' })).toBe(link);
});
