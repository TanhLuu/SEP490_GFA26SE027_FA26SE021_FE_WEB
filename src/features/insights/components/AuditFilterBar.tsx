import { useState, type ReactNode } from 'react';
import {
  ClearFiltersButton,
  FilterSelect,
  ListToolbar,
  SearchInput,
} from '@/shared/ui/ListToolbar';
import { defaultPeriodDays, toPeriod } from '../model/insightsModel';

export interface AuditDraft {
  from: string;
  to: string;
  category: string;
  result: string;
}

export interface AuditFilterBarProps {
  draft: AuditDraft;
  onApplyFilter: (newDraft: AuditDraft) => void;
  onReload: () => void;
  isLoading: boolean;
  totalCount?: number;
  filteredCount?: number;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isTenant?: boolean;
  /** Page actions on the filter row, for example exporting the filtered events. */
  actions?: ReactNode;
}

const PRESETS = [
  [1, 'Hôm nay'],
  [7, '7 ngày qua'],
  [30, '30 ngày qua'],
] as const;
const DEFAULT_DAYS = 7;
const DATE_INPUT =
  'h-10 rounded-[10px] border border-border bg-surface px-2.5 text-[13.5px] text-fg focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none aria-invalid:border-danger';

/** The preset matching a date range, or null for a custom range. */
function presetOf(draft: AuditDraft) {
  const match = PRESETS.find(([days]) => {
    const range = defaultPeriodDays(days);
    return range.from === draft.from && range.to === draft.to;
  });
  return match ? match[0] : null;
}

/** One filter row like the other lists; a custom range adds two date fields to the same row. */
export function AuditFilterBar({
  draft,
  onApplyFilter,
  isLoading,
  searchQuery,
  onSearchChange,
  isTenant = false,
  actions,
}: AuditFilterBarProps) {
  const preset = presetOf(draft);
  const [custom, setCustom] = useState(preset === null);
  const [from, setFrom] = useState(draft.from);
  const [to, setTo] = useState(draft.to);
  const [dateError, setDateError] = useState<string | null>(null);
  const filtered =
    Boolean(searchQuery.trim() || draft.category || draft.result) ||
    custom ||
    preset !== DEFAULT_DAYS;

  function applyDates() {
    if (!toPeriod(from, to)) {
      setDateError('Chọn tối đa 366 ngày; ngày bắt đầu không sau ngày kết thúc.');
      return;
    }
    setDateError(null);
    onApplyFilter({ ...draft, from, to });
  }

  return (
    <>
      <ListToolbar>
        <SearchInput
          label="Tìm kiếm nhật ký"
          placeholder="Mã hành động, loại tài nguyên, IP…"
          maxLength={200}
          value={searchQuery}
          onChange={onSearchChange}
        />
        <FilterSelect
          label="Thời gian"
          value={custom ? 'custom' : String(preset ?? 'custom')}
          options={[
            ...PRESETS.map(([days, label]) => [String(days), label] as const),
            ['custom', 'Tùy chỉnh…'],
          ]}
          onChange={(value) => {
            setDateError(null);
            if (value === 'custom') {
              setFrom(draft.from);
              setTo(draft.to);
              setCustom(true);
              return;
            }
            const range = defaultPeriodDays(Number(value));
            setCustom(false);
            setFrom(range.from);
            setTo(range.to);
            onApplyFilter({ ...draft, ...range });
          }}
        />
        {custom ? (
          <span className="inline-flex items-center gap-1.5">
            <input
              type="date"
              aria-label="Từ ngày (giờ Việt Nam)"
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? 'audit-filter-date-error' : undefined}
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setDateError(null);
              }}
              className={DATE_INPUT}
            />
            <span aria-hidden="true" className="text-fg-muted">
              –
            </span>
            <input
              type="date"
              aria-label="Đến ngày (giờ Việt Nam)"
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? 'audit-filter-date-error' : undefined}
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setDateError(null);
              }}
              className={DATE_INPUT}
            />
            <button
              type="button"
              disabled={isLoading}
              onClick={applyDates}
              className="inline-flex h-10 items-center rounded-[10px] border border-border bg-surface px-3 text-[13.5px] font-semibold text-fg hover:bg-subtle disabled:opacity-50"
            >
              Áp dụng
            </button>
          </span>
        ) : null}
        <FilterSelect
          label="Nhóm"
          value={draft.category}
          options={[
            ['', 'Tất cả'],
            ['SECURITY', 'Bảo mật'],
            ['BUSINESS', 'Nghiệp vụ'],
            ['ADMIN', isTenant ? 'Quản lý hiệp hội' : 'Quản lý hệ thống'],
            ['PAYMENT', 'Thanh toán'],
            ['PRIVILEGED_ACCESS', 'Quyền quản trị'],
          ]}
          onChange={(category) => onApplyFilter({ ...draft, category })}
        />
        <FilterSelect
          label="Kết quả"
          value={draft.result}
          options={[
            ['', 'Tất cả'],
            ['SUCCESS', 'Thành công'],
            ['FAILURE', 'Thất bại'],
            ['DENIED', 'Bị từ chối'],
          ]}
          onChange={(result) => onApplyFilter({ ...draft, result })}
        />
        {filtered ? (
          <ClearFiltersButton
            onClick={() => {
              const range = defaultPeriodDays(DEFAULT_DAYS);
              setCustom(false);
              setDateError(null);
              setFrom(range.from);
              setTo(range.to);
              onSearchChange('');
              onApplyFilter({ ...range, category: '', result: '' });
            }}
          />
        ) : null}
        {actions ? <div className="ml-auto flex items-center gap-3">{actions}</div> : null}
      </ListToolbar>
      {dateError ? (
        <p
          id="audit-filter-date-error"
          role="alert"
          className="border-b border-border px-4 py-2 text-[13px] font-medium text-danger"
        >
          {dateError}
        </p>
      ) : null}
      {isLoading ? (
        <span role="status" className="sr-only">
          Đang cập nhật nhật ký…
        </span>
      ) : null}
    </>
  );
}
