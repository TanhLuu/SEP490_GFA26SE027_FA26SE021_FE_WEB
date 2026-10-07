import { useCallback, useState, type KeyboardEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, TextField } from '@/shared/ui';
import { lookupApi, type CompanyLookupItem, type MembershipPage } from '../api/lookupApi';
import { communityErrorMessage } from '../model/communityErrors';

const MIN_LENGTH = 2;

/**
 * Association company lookup used inside other forms. It renders no `<form>` of its own (nested
 * forms would submit the outer editor), so search runs from the button or the Enter key.
 */
export function CompanySearch({
  tenantId,
  disabled,
  onSelect,
}: {
  tenantId: string;
  disabled?: boolean;
  onSelect: (company: CompanyLookupItem) => void;
}) {
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState<{ term: string; page: number } | null>(null);
  const loader = useCallback(
    (signal: AbortSignal): Promise<MembershipPage<CompanyLookupItem> | null> =>
      query ? lookupApi.companies(tenantId, query.term, query.page, signal) : Promise.resolve(null),
    [tenantId, query],
  );
  const results = useAsyncResource(loader);
  const search = () => {
    const term = draft.trim();
    if (term.length >= MIN_LENGTH) setQuery({ term, page: 1 });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    search();
  };
  const page = results.data;
  const lastPage = page ? Math.max(1, Math.ceil(page.total / page.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[16rem] flex-1">
          <TextField
            label="Tìm doanh nghiệp (tên hoặc mã số thuế)"
            value={draft}
            maxLength={255}
            disabled={disabled}
            hint="Nhập ít nhất 2 ký tự rồi chọn doanh nghiệp từ kết quả."
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        <Button
          variant="outline"
          disabled={disabled || draft.trim().length < MIN_LENGTH}
          loading={!!query && results.status === 'loading'}
          onClick={search}
        >
          Tìm
        </Button>
      </div>
      {query && results.status === 'error' ? (
        <p className="text-caption text-danger">
          {communityErrorMessage(results.error, {
            forbidden: 'Tài khoản không có quyền tra cứu doanh nghiệp của hiệp hội.',
          })}
        </p>
      ) : null}
      {page && page.items.length === 0 ? (
        <p className="text-body text-fg-secondary">
          Không tìm thấy doanh nghiệp đang hoạt động phù hợp.
        </p>
      ) : null}
      {page && page.items.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Kết quả tìm doanh nghiệp">
          {page.items.map((company) => (
            <li key={company.companyId}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(company)}
                className="w-full rounded-md border border-border bg-surface px-4 py-3 text-left text-body font-semibold text-fg transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {company.displayName}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {page && lastPage > 1 && query ? (
        <div className="flex items-center gap-2 text-body text-fg-secondary">
          <Button
            variant="ghost"
            disabled={query.page <= 1}
            onClick={() => setQuery({ ...query, page: query.page - 1 })}
          >
            Trang trước
          </Button>
          Trang {query.page} / {lastPage}
          <Button
            variant="ghost"
            disabled={query.page >= lastPage}
            onClick={() => setQuery({ ...query, page: query.page + 1 })}
          >
            Trang sau
          </Button>
        </div>
      ) : null}
    </div>
  );
}
