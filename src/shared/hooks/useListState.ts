import { useSearchParams } from 'react-router';
import { pageParam } from '@/shared/utils/pageParam';

const PAGE_SIZES = [20, 30, 40, 50];
/** "Tất cả" written in the address when the list opens on another status. */
const ALL = 'ALL';

/**
 * Status, search text, page and any other filter of a list, kept in the address: opening a record and coming
 * back, or reloading, shows the same rows. `initial` is the status the list opens with.
 */
export function useListState(statuses: readonly string[], initial = '') {
  const [params, setParams] = useSearchParams();
  const requested = params.get('status') ?? '';
  const status = statuses.includes(requested) ? requested : requested === ALL ? '' : initial;
  const search = (params.get('search') ?? '').trim().slice(0, 200);
  const size = Number(params.get('size'));
  const pageSize = PAGE_SIZES.includes(size) ? size : 20;

  const update = (changes: Record<string, string>, replace = false) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes))
          if (value) next.set(key, value);
          else next.delete(key);
        return next;
      },
      { replace },
    );
  return {
    status,
    search,
    page: pageParam(params.get('page')),
    pageSize,
    /** Query string that restores this list, for links into a record. */
    back: params.size ? `?${params.toString()}` : '',
    /** A filter of this list only, for example the role of a Staff member. */
    filter: (key: string) => params.get(key) ?? '',
    /** A new filter always starts again from the first page. */
    setFilter: (key: string, value: string) => update({ [key]: value, page: '' }),
    setStatus: (value: string) =>
      update({ status: value === initial ? '' : value || ALL, page: '' }),
    setSearch: (value: string) => update({ search: value, page: '' }, true),
    setPage: (value: number) => update({ page: value > 1 ? String(value) : '' }),
    setPageSize: (value: number) => update({ size: value === 20 ? '' : String(value), page: '' }),
    /** Clears the status, the search text and the named filters together. */
    clear: (...keys: string[]) =>
      update(Object.fromEntries(['status', 'search', 'page', ...keys].map((key) => [key, '']))),
  };
}
