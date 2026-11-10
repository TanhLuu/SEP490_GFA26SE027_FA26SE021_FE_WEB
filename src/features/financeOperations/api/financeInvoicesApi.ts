import { financeApi } from '@/features/payment';
import { platformApi } from '@/features/platform';
import type { FinanceInvoicePage } from '../model/financeContracts';

type InvoiceQuery = Record<string, string | number | undefined>;
const normalizeName = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();

/** Resolve names once per submitted query; Billing filters the union before totals and pagination. */
export async function searchFinanceInvoices(
  query: InvoiceQuery,
  signal: AbortSignal,
): Promise<FinanceInvoicePage> {
  const search = String(query.search ?? '').trim();
  const matches = new Set<string>();
  if (search) {
    const term = normalizeName(search);
    for (let page = 1; ; page++) {
      const result = await platformApi.adminTenants({ page, pageSize: 100 }, signal);
      for (const tenant of result.items) {
        if (
          normalizeName(tenant.legalName).includes(term) ||
          normalizeName(tenant.tenantCode ?? '').includes(term)
        )
          matches.add(tenant.tenantId);
      }
      if (matches.size > 100)
        throw new Error('Có quá nhiều hiệp hội phù hợp. Vui lòng nhập tên cụ thể hơn.');
      if (page >= result.totalPages || result.items.length === 0) break;
      if (page >= 100) throw new Error('Danh sách hiệp hội quá lớn để tìm kiếm.');
    }
  }
  return financeApi.invoices<FinanceInvoicePage>(
    {
      ...query,
      search: search || undefined,
      searchTenantIds: matches.size ? [...matches].join(',') : undefined,
    },
    signal,
  );
}
