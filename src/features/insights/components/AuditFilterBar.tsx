import { useState, type FormEvent } from 'react';
import { Icon } from '@/shared/ui';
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
  onReset: () => void;
  onReload: () => void;
  isLoading: boolean;
  totalCount?: number;
  filteredCount?: number;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isTenant?: boolean;
}

const RESULT_DOTS: Record<string, string> = {
  SUCCESS: 'bg-emerald-500',
  FAILURE: 'bg-rose-500',
  DENIED: 'bg-amber-500',
};

const RESULT_LABELS: Record<string, string> = {
  SUCCESS: 'Thành công',
  FAILURE: 'Thất bại',
  DENIED: 'Bị từ chối',
};

export function AuditFilterBar({
  draft,
  onApplyFilter,
  onReset,
  isLoading,
  totalCount,
  filteredCount,
  searchQuery,
  onSearchChange,
  isTenant = false,
}: AuditFilterBarProps) {
  const [showCustomDate, setShowCustomDate] = useState(false);
  const [customFrom, setCustomFrom] = useState(draft.from);
  const [customTo, setCustomTo] = useState(draft.to);
  const [dateError, setDateError] = useState<string | null>(null);

  const presets = [
    { days: 1, label: 'Hôm nay' },
    { days: 7, label: '7 ngày qua' },
    { days: 30, label: '30 ngày qua' },
  ];

  const CATEGORY_LABELS: Record<string, string> = {
    SECURITY: 'Bảo mật',
    BUSINESS: 'Nghiệp vụ',
    ADMIN: isTenant ? 'Quản lý hiệp hội' : 'Quản lý hệ thống',
    PAYMENT: 'Thanh toán',
    PRIVILEGED_ACCESS: 'Quyền quản trị',
  };

  const handleCustomDateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!toPeriod(customFrom, customTo)) {
      setDateError('Chọn tối đa 366 ngày; ngày bắt đầu không sau ngày kết thúc.');
      return;
    }
    setDateError(null);
    onApplyFilter({ ...draft, from: customFrom, to: customTo });
  };

  const formatDateDisplay = (val: string) => {
    try {
      const parts = val.split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      return val;
    } catch {
      return val;
    }
  };

  const initial = defaultPeriodDays(7);
  const hasNonDefaultFilter =
    draft.category !== '' ||
    draft.result !== '' ||
    searchQuery.trim() !== '' ||
    draft.from !== initial.from ||
    draft.to !== initial.to;

  return (
    <div className="sa-audit-filters flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3.5 sm:p-4 shadow-2xs">
      {/* 1. Main Compact Toolbar Row */}
      <div className="sa-audit-controls flex flex-wrap items-center gap-2.5">
        {/* Live Search Input */}
        <div className="sa-audit-search relative flex-1 min-w-[200px] sm:min-w-[240px]">
          <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted">
            <Icon name="search" className="h-4 w-4" />
          </div>
          <input
            type="text"
            aria-label="Tìm kiếm nhật ký"
            maxLength={200}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm mã hành động, loại tài nguyên, IP..."
            className="h-9 w-full rounded-xl border border-border bg-subtle/30 pl-9 pr-8 text-xs text-fg placeholder:text-fg-muted focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/10 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="sa-audit-search-clear absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg transition-colors cursor-pointer"
              aria-label="Xóa nội dung tìm kiếm"
              title="Xóa tìm kiếm"
            >
              <Icon name="close" className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Date Presets Group */}
        <div
          className="sa-audit-presets flex items-center gap-1.5"
          role="group"
          aria-label="Khoảng ngày"
        >
          {presets.map(({ days, label }) => {
            const range = defaultPeriodDays(days);
            const active = !showCustomDate && draft.from === range.from && draft.to === range.to;
            return (
              <button
                key={days}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCustomFrom(range.from);
                  setCustomTo(range.to);
                  setShowCustomDate(false);
                  setDateError(null);
                  onApplyFilter({ ...draft, ...range });
                }}
                className={[
                  'inline-flex h-9 items-center rounded-xl px-2.5 sm:px-3 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-primary text-fg-on-action shadow-2xs'
                    : 'border border-border/60 bg-subtle text-fg-secondary hover:bg-subtle/80 hover:text-fg',
                ].join(' ')}
              >
                {label}
              </button>
            );
          })}

          <button
            type="button"
            aria-expanded={showCustomDate}
            aria-controls="audit-custom-dates"
            onClick={() => {
              if (!showCustomDate) {
                setCustomFrom(draft.from);
                setCustomTo(draft.to);
                setDateError(null);
              }
              setShowCustomDate(!showCustomDate);
            }}
            className={[
              'inline-flex h-9 items-center gap-1 rounded-xl px-2.5 sm:px-3 text-xs font-medium transition-colors cursor-pointer',
              showCustomDate
                ? 'border border-primary bg-primary-subtle text-primary font-semibold'
                : 'border border-border/60 bg-subtle text-fg-secondary hover:text-fg hover:bg-subtle/80',
            ].join(' ')}
          >
            <span>Tùy chỉnh ngày</span>
            <Icon
              name="chevron"
              className={`h-3 w-3 transition-transform ${showCustomDate ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {/* Category Dropdown */}
        <div className="sa-audit-select relative">
          <select
            value={draft.category}
            onChange={(e) => onApplyFilter({ ...draft, category: e.target.value })}
            aria-label="Nhóm hoạt động"
            className="h-9 rounded-xl border border-border bg-surface px-3 text-xs text-fg hover:border-border-strong focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10 transition-colors cursor-pointer"
          >
            <option value="">Tất cả nhóm</option>
            <option value="SECURITY">Bảo mật</option>
            <option value="BUSINESS">Nghiệp vụ</option>
            <option value="ADMIN">{isTenant ? 'Quản lý hiệp hội' : 'Quản lý hệ thống'}</option>
            <option value="PAYMENT">Thanh toán</option>
            <option value="PRIVILEGED_ACCESS">Quyền quản trị</option>
          </select>
        </div>

        {/* Result Dropdown */}
        <div className="sa-audit-select relative">
          <select
            value={draft.result}
            onChange={(e) => onApplyFilter({ ...draft, result: e.target.value })}
            aria-label="Kết quả"
            className="h-9 rounded-xl border border-border bg-surface px-3 text-xs text-fg hover:border-border-strong focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10 transition-colors cursor-pointer"
          >
            <option value="">Tất cả kết quả</option>
            <option value="SUCCESS">Thành công</option>
            <option value="FAILURE">Thất bại</option>
            <option value="DENIED">Bị từ chối</option>
          </select>
        </div>

        {/* Action Buttons: Reset & Reload */}
        <div className="sa-audit-actions flex items-center gap-1.5 ml-auto">
          {hasNonDefaultFilter && (
            <button
              type="button"
              onClick={() => {
                setShowCustomDate(false);
                setDateError(null);
                onReset();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 sm:px-3 text-xs font-medium text-fg-secondary hover:border-danger hover:text-danger hover:bg-danger-subtle/20 transition-colors cursor-pointer"
              title="Đặt lại bộ lọc về mặc định"
            >
              <Icon name="close" className="h-3.5 w-3.5" />
              <span>Đặt lại</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Custom Date Inline Sub-bar */}
      {showCustomDate && (
        <form
          id="audit-custom-dates"
          noValidate
          onSubmit={handleCustomDateSubmit}
          className="sa-audit-date-form flex flex-wrap items-end gap-2.5 rounded-xl border border-primary/20 bg-primary-subtle/15 p-2.5 text-xs transition-all"
        >
          <div className="flex flex-col gap-1">
            <label
              htmlFor="audit-filter-from"
              className="text-[11px] font-medium text-fg-secondary"
            >
              Từ ngày (giờ Việt Nam)
            </label>
            <input
              id="audit-filter-from"
              type="date"
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? 'audit-filter-date-error' : undefined}
              value={customFrom}
              onChange={(e) => {
                setCustomFrom(e.target.value);
                setDateError(null);
              }}
              className="h-8 rounded-lg border border-border bg-surface px-2 text-xs text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="audit-filter-to" className="text-[11px] font-medium text-fg-secondary">
              Đến ngày (giờ Việt Nam)
            </label>
            <input
              id="audit-filter-to"
              type="date"
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? 'audit-filter-date-error' : undefined}
              value={customTo}
              onChange={(e) => {
                setCustomTo(e.target.value);
                setDateError(null);
              }}
              className="h-8 rounded-lg border border-border bg-surface px-2 text-xs text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
            />
          </div>
          <div className="flex items-center gap-1.5 ml-auto sm:ml-0">
            <button
              type="submit"
              disabled={isLoading}
              className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-fg-on-action hover:bg-primary-hover transition-colors cursor-pointer disabled:opacity-50"
            >
              Áp dụng ngày
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomFrom(draft.from);
                setCustomTo(draft.to);
                setShowCustomDate(false);
                setDateError(null);
              }}
              className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs text-fg-secondary hover:text-fg hover:bg-subtle transition-colors cursor-pointer"
            >
              Đóng
            </button>
          </div>
          {dateError && (
            <span
              id="audit-filter-date-error"
              role="alert"
              className="w-full text-xs text-danger font-medium"
            >
              {dateError}
            </span>
          )}
        </form>
      )}

      {/* 3. Sleek Active Badges & Counter Strip */}
      <div className="sa-audit-summary flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-border/50">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-fg-muted">Đang lọc:</span>

          {/* Date Chip */}
          <span className="inline-flex items-center gap-1 rounded-md bg-subtle border border-border/60 px-2 py-0.5 text-[11px] text-fg-secondary font-medium">
            <span>
              {isTenant ? '📅 ' : null}
              {formatDateDisplay(draft.from)} – {formatDateDisplay(draft.to)}
            </span>
          </span>

          {/* Category Chip */}
          {draft.category && (
            <span className="inline-flex items-center gap-1 rounded-md bg-primary-subtle border border-primary/20 px-2 py-0.5 text-[11px] text-primary font-medium">
              <span>
                {isTenant ? '🏷️ ' : null}
                {CATEGORY_LABELS[draft.category] ?? draft.category}
              </span>
              <button
                type="button"
                onClick={() => onApplyFilter({ ...draft, category: '' })}
                className="hover:opacity-75 cursor-pointer ml-0.5"
                aria-label="Bỏ lọc nhóm này"
                title="Bỏ lọc nhóm này"
              >
                <Icon name="close" className="h-2.5 w-2.5" />
              </button>
            </span>
          )}

          {/* Result Chip */}
          {draft.result && (
            <span className="inline-flex items-center gap-1 rounded-md bg-subtle border border-border/60 px-2 py-0.5 text-[11px] text-fg-secondary font-medium">
              <span
                className={`h-1.5 w-1.5 rounded-full ${RESULT_DOTS[draft.result] ?? 'bg-fg-muted'}`}
              />
              <span>{RESULT_LABELS[draft.result] ?? draft.result}</span>
              <button
                type="button"
                onClick={() => onApplyFilter({ ...draft, result: '' })}
                className="hover:opacity-75 cursor-pointer ml-0.5"
                aria-label="Bỏ lọc kết quả này"
                title="Bỏ lọc kết quả này"
              >
                <Icon name="close" className="h-2.5 w-2.5" />
              </button>
            </span>
          )}

          {/* Search Query Chip */}
          {searchQuery.trim() && (
            <span className="inline-flex items-center gap-1 rounded-md bg-subtle border border-border/60 px-2 py-0.5 text-[11px] text-fg-secondary font-medium">
              <span>
                {isTenant ? '🔍 ' : null}&ldquo;{searchQuery}&rdquo;
              </span>
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="hover:opacity-75 cursor-pointer ml-0.5"
                title="Xóa tìm kiếm"
              >
                <Icon name="close" className="h-2.5 w-2.5" />
              </button>
            </span>
          )}
        </div>

        {!isTenant && isLoading ? (
          <span role="status" className="sa-audit-updating text-fg-secondary">
            Đang cập nhật nhật ký…
          </span>
        ) : null}
        {/* Counter */}
        {totalCount !== undefined && (
          <div className="text-[11px] text-fg-muted ml-auto">
            {filteredCount !== undefined && filteredCount !== totalCount ? (
              <span>
                Khớp <strong className="text-primary font-semibold">{filteredCount}</strong> /{' '}
                {totalCount.toLocaleString('vi-VN')} sự kiện
              </span>
            ) : (
              <span>
                Tổng số{' '}
                <strong className="text-fg font-semibold">
                  {totalCount.toLocaleString('vi-VN')}
                </strong>{' '}
                sự kiện
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
