import { useSearchParams } from 'react-router';
import { pageParam } from '@/shared/utils/pageParam';
import { INVOICE_STATUS_TABS, SOURCE_FILTERS } from './invoicePresentation';
import { periodFromUrl, periodProblem } from './invoicePeriod';

type FilterKey = 'search' | 'status' | 'sourceType' | 'fromDate' | 'toDate';
const FILTER_KEYS: readonly FilterKey[] = ['search', 'status', 'sourceType', 'fromDate', 'toDate'];
const PAGE_SIZES = [20, 30, 40, 50];
const known = (options: readonly { value: string }[], value: string | null) =>
  options.some((option) => option.value === value) ? (value ?? '') : '';

/**
 * Filters, page and page size of an invoice list, kept in the address: opening an invoice and coming back, or
 * reloading, shows the same rows. Shared by the association and the Super Admin list.
 */
export function useInvoiceListState() {
  const [params, setParams] = useSearchParams();
  const search = (params.get('search') ?? '').trim().slice(0, 100);
  const status = known(INVOICE_STATUS_TABS, params.get('status'));
  const sourceType = known(SOURCE_FILTERS, params.get('sourceType'));
  const period = periodFromUrl(params);
  const page = pageParam(params.get('page'));
  const size = Number(params.get('size'));
  const pageSize = PAGE_SIZES.includes(size) ? size : 20;

  const update = (changes: Record<string, string>) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes))
        if (value) next.set(key, value);
        else next.delete(key);
      return next;
    });
  return {
    search,
    status,
    sourceType,
    period,
    problem: periodProblem(period),
    page,
    pageSize,
    active: Boolean(search || status || sourceType || period),
    /** Query string that restores this list, for links into an invoice. */
    back: params.toString(),
    /** The part of the Billing query both lists share. */
    query: {
      search: search || undefined,
      status: status && status !== 'OVERDUE' ? status : undefined,
      overdueOnly: status === 'OVERDUE' ? 'true' : undefined,
      // An overdue invoice can no longer be paid, so it is listed only under "Quá hạn".
      excludeOverdue: status === 'ISSUED' ? 'true' : undefined,
      fromDate: period?.fromDate,
      toDate: period?.toDate,
      page,
      pageSize,
    },
    /** A new filter always starts again from the first page. */
    filter: (changes: Partial<Record<FilterKey, string>>) => update({ ...changes, page: '' }),
    clear: () => update(Object.fromEntries([...FILTER_KEYS, 'page'].map((key) => [key, '']))),
    setPage: (next: number) => update({ page: next > 1 ? String(next) : '' }),
    setPageSize: (next: number) => update({ size: next === 20 ? '' : String(next), page: '' }),
  };
}
export type InvoiceListState = ReturnType<typeof useInvoiceListState>;
