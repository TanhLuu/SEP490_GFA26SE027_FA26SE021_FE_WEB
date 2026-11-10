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
  expect(mocks.invoices).toHaveBeenCalledWith(
    { page: 1, search: undefined, searchTenantIds: undefined },
    expect.anything(),
  );
});

test('searches every directory page, matches Vietnamese names and preserves pagination/status', async () => {
  mocks.tenants
    .mockResolvedValueOnce({
      items: [{ tenantId: 'a', legalName: 'Hiệp hội khác' }],
      totalPages: 2,
    })
    .mockResolvedValueOnce({
      items: [
        { tenantId: 'b', legalName: 'Hiệp hội Đà Nẵng' },
        { tenantId: 'c', legalName: 'Đà Nẵng mới' },
      ],
      totalPages: 2,
    });
  const abort = signal();
  await searchFinanceInvoices({ search: '  DA NANG  ', status: 'PAID', page: 2 }, abort);
  expect(mocks.tenants).toHaveBeenNthCalledWith(2, { page: 2, pageSize: 100 }, abort);
  expect(mocks.invoices).toHaveBeenCalledWith(
    { search: 'DA NANG', status: 'PAID', page: 2, searchTenantIds: 'b,c' },
    abort,
  );
});

test('an invoice-code search still runs when no association name matches', async () => {
  mocks.tenants.mockResolvedValue({
    items: [{ tenantId: 'a', legalName: 'Hòa Bình' }],
    totalPages: 1,
  });
  await searchFinanceInvoices({ search: 'INV-123' }, signal());
  expect(mocks.invoices).toHaveBeenCalledWith(
    { search: 'INV-123', searchTenantIds: undefined },
    expect.anything(),
  );
});

test('a failed directory lookup cannot silently return partial search results', async () => {
  mocks.tenants.mockRejectedValue(new Error('directory unavailable'));
  await expect(searchFinanceInvoices({ search: 'Hòa Bình' }, signal())).rejects.toThrow(
    'directory unavailable',
  );
  expect(mocks.invoices).not.toHaveBeenCalled();
});

test('too many matching associations asks for a narrower search instead of truncating results', async () => {
  mocks.tenants
    .mockResolvedValueOnce({
      items: Array.from({ length: 100 }, (_, i) => ({
        tenantId: String(i),
        legalName: 'Hiệp hội',
      })),
      totalPages: 2,
    })
    .mockResolvedValueOnce({ items: [{ tenantId: '101', legalName: 'Hiệp hội' }], totalPages: 2 });
  await expect(searchFinanceInvoices({ search: 'Hiệp hội' }, signal())).rejects.toThrow(
    'nhập tên cụ thể hơn',
  );
  expect(mocks.invoices).not.toHaveBeenCalled();
});
