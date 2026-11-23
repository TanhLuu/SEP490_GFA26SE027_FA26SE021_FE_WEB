import { financeApi } from '@/features/payment';
import type { FinanceInvoicePage } from '../model/financeContracts';

type InvoiceQuery = Record<string, string | number | undefined>;
/** Billing resolves association names and filters the union before totals and pagination. */
export async function searchFinanceInvoices(
  query: InvoiceQuery,
  signal: AbortSignal,
): Promise<FinanceInvoicePage> {
  const search = String(query.search ?? '').trim();
  return financeApi.invoices<FinanceInvoicePage>(
    {
      ...query,
      search: search || undefined,
    },
    signal,
  );
}
