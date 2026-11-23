import { useState, type FormEvent } from 'react';
import { useResource } from '@/shared/hooks/useResource';
import { rows, type Row } from '@/shared/types/records';
import { Button } from '@/shared/ui/Button';
import { PageControls, ResourceFeedback } from '@/shared/ui/RecordView';
import { TextField } from '@/shared/ui/TextField';

interface PickerOption {
  id: string;
  title: string;
  subtitle?: string;
  disabled?: boolean;
}

interface EntitySearchPickerProps {
  /** Search field label. */
  label: string;
  /** Reads one page of candidates through the feature API, with `search`, `page` and `pageSize`. */
  load: (
    query: { search: string | null; page: number; pageSize: number },
    signal: AbortSignal,
  ) => Promise<Row>;
  /** Minimum search length before querying; 0 lists without a term. */
  minLength?: number;
  pageSize?: number;
  totalKey?: 'total' | 'totalCount';
  disabled?: boolean;
  hint?: string;
  emptyMessage: string;
  toOption: (item: Row) => PickerOption;
  selectedId?: string;
  onSelect: (option: PickerOption) => void;
}

/**
 * Lets the user find and choose a backend entity instead of typing its identifier. The chosen ID always
 * comes from the backend response; nothing is accepted from free text.
 */
export function EntitySearchPicker({
  label,
  load,
  minLength = 0,
  pageSize = 20,
  totalKey = 'total',
  disabled = false,
  hint,
  emptyMessage,
  toOption,
  selectedId,
  onSelect,
}: EntitySearchPickerProps) {
  const [draft, setDraft] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState<string | null>(minLength === 0 ? '' : null);
  const resource = useResource<Row>(
    search === null ? null : (signal) => load({ search: search || null, page, pageSize }, signal),
    [search, page, pageSize],
  );
  const options = resource.data ? rows(resource.data.items).map(toOption) : [];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = draft.trim();
    if (term.length < minLength) return;
    setPage(1);
    setSearch(term);
  }

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3" noValidate>
        <div className="min-w-[16rem] flex-1">
          <TextField
            label={label}
            value={draft}
            maxLength={200}
            disabled={disabled}
            hint={hint}
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          disabled={disabled || draft.trim().length < minLength}
        >
          Tìm
        </Button>
      </form>
      {search !== null ? <ResourceFeedback {...resource} /> : null}
      {search !== null && resource.data && options.length === 0 ? (
        <p className="text-body text-fg-secondary">{emptyMessage}</p>
      ) : null}
      {options.length > 0 ? (
        <ul className="space-y-2" aria-label={`Kết quả: ${label}`}>
          {options.map((option) => {
            const selected = option.id === selectedId;
            return (
              <li key={option.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled || resource.loading || !!resource.error || option.disabled}
                  onClick={() => onSelect(option)}
                  className={[
                    'w-full rounded-md border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
                    selected
                      ? 'border-primary bg-primary-subtle'
                      : 'border-border bg-surface hover:border-primary',
                  ].join(' ')}
                >
                  <span className="block text-body font-semibold text-fg">{option.title}</span>
                  {option.subtitle ? (
                    <span className="block text-caption text-fg-secondary">{option.subtitle}</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {resource.data ? (
        <PageControls
          page={page}
          total={Number(resource.data[totalKey])}
          pageSize={pageSize}
          onPage={setPage}
          disabled={disabled || resource.loading || !!resource.error}
        />
      ) : null}
    </div>
  );
}
