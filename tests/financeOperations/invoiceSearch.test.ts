import { beforeEach, expect, test, vi } from 'vitest';
import { searchFinanceInvoices } from '@/features/financeOperations/api/financeInvoicesApi';

const mocks = vi.hoisted(() => ({ tenants: vi.fn(), invoices: vi.fn() }));
vi.mock('@/features/platform', () => ({ platformApi: { adminTenants: mocks.tenants } }));
vi.mock('@/features/payment', () => ({ financeApi: { invoices: mocks.invoices } }));

beforeEach(() => {
  mocks.tenants.mockReset();
  mocks.invoices.mockReset().mockResolvedValue({ items: [] });
});
const signal = () => new AbortController().signal;

test('an unfiltered list does not load all associations', async () => {
  await searchFinanceInvoices({ page: 1 }, signal());
  expect(mocks.tenants).not.toHaveBeenCalled();
  expect(mocks.invoices).toHaveBeenCalledWith({ page: 1, search: undefined }, expect.anything());
});

test('submits association text to Billing once, preserving pagination/status without directory requests', async () => {
  const abort = signal();
  await searchFinanceInvoices({ search: '  DA NANG  ', status: 'PAID', page: 2 }, abort);
  expect(mocks.tenants).not.toHaveBeenCalled();
  expect(mocks.invoices).toHaveBeenCalledWith(
    { search: 'DA NANG', status: 'PAID', page: 2 },
    abort,
  );
});

test('an invoice-code search still runs when no association name matches', async () => {
  mocks.tenants.mockResolvedValue({
    items: [{ tenantId: 'a', legalName: 'Hòa Bình' }],
    totalPages: 1,
  });
  await searchFinanceInvoices({ search: 'INV-123' }, signal());
  expect(mocks.invoices).toHaveBeenCalledWith({ search: 'INV-123' }, expect.anything());
});

test('a failed directory lookup cannot silently return partial search results', async () => {
  mocks.invoices.mockRejectedValue(new Error('directory unavailable'));
  await expect(searchFinanceInvoices({ search: 'Hòa Bình' }, signal())).rejects.toThrow(
    'directory unavailable',
  );
  expect(mocks.invoices).toHaveBeenCalledTimes(1);
});

test('too many matching associations asks for a narrower search instead of truncating results', async () => {
  mocks.invoices.mockRejectedValue(new Error('Vui lòng nhập tên cụ thể hơn'));
  await expect(searchFinanceInvoices({ search: 'Hiệp hội' }, signal())).rejects.toThrow(
    'nhập tên cụ thể hơn',
  );
  expect(mocks.tenants).not.toHaveBeenCalled();
});
