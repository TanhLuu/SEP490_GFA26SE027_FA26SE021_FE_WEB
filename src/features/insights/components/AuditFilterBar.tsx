import { useState, type FormEvent } from 'react';
import { Button, Icon, type IconName } from '@/shared/ui';
import {
  AUDIT_CATEGORIES,
  AUDIT_RESULTS,
  type AuditCategory,
  type AuditResult,
} from '../model/contracts';
import { defaultPeriodDays, toPeriod } from '../model/insightsModel';

const AUDIT_CATEGORY_CONFIG: Record<
  AuditCategory,
  { label: string; icon: IconName; description: string }
> = {
  SECURITY: {
    label: 'Bảo mật',
    icon: 'shield',
    description: 'Đăng nhập, xác thực, phiên làm việc',
  },
  BUSINESS: {
    label: 'Nghiệp vụ',
    icon: 'business',
    description: 'Hội viên, sự kiện, kết nối',
  },
  ADMIN: {
    label: 'Quản lý hệ thống',
    icon: 'layout',
    description: 'Hiệp hội, tài khoản, cấu hình',
  },
  PAYMENT: {
    label: 'Thanh toán',
    icon: 'payments',
    description: 'Hóa đơn, giao dịch thanh toán',
  },
  PRIVILEGED_ACCESS: {
    label: 'Quyền quản trị',
    icon: 'key',
    description: 'Truy cập bằng quyền quản trị nền tảng',
  },
};

const AUDIT_RESULT_CONFIG: Record<
  AuditResult,
  { label: string; dotColor: string; activeClass: string }
> = {
  SUCCESS: {
    label: 'Thành công',
    dotColor: 'bg-emerald-500',
    activeClass: 'border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500',
  },
  FAILURE: {
    label: 'Thất bại',
    dotColor: 'bg-rose-500',
    activeClass: 'border-rose-500 bg-rose-50 text-rose-700 ring-1 ring-rose-500',
  },
  DENIED: {
    label: 'Bị từ chối',
    dotColor: 'bg-amber-500',
    activeClass: 'border-amber-500 bg-amber-50 text-amber-700 ring-1 ring-amber-500',
  },
};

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
}

export function AuditFilterBar({
  draft,
  onApplyFilter,
  onReset,
  onReload,
  isLoading,
  totalCount,
  filteredCount,
  searchQuery,
  onSearchChange,
}: AuditFilterBarProps) {
  const [showCustomDate, setShowCustomDate] = useState(false);
  const [customFrom, setCustomFrom] = useState(draft.from);
  const [customTo, setCustomTo] = useState(draft.to);
  const [dateError, setDateError] = useState<string | null>(null);

  const today = defaultPeriodDays(1);
  const presets = [
    { label: 'Hôm nay', range: today },
    { label: '7 ngày qua', range: defaultPeriodDays(7) },
    { label: '30 ngày qua', range: defaultPeriodDays(30) },
    {
      label: 'Tháng này',
      range: { from: `${today.to.slice(0, 7)}-01`, to: today.to },
    },
  ];

  const isPresetActive = (range: { from: string; to: string }) =>
    draft.from === range.from && draft.to === range.to;

  const handleSelectPreset = (range: { from: string; to: string }) => {
    setCustomFrom(range.from);
    setCustomTo(range.to);
    setDateError(null);
    setShowCustomDate(false);
    onApplyFilter({ ...draft, from: range.from, to: range.to });
  };

  const handleCustomDateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!toPeriod(customFrom, customTo)) {
      setDateError(
        'Khoảng ngày không hợp lệ (tối đa 366 ngày, ngày bắt đầu không sau ngày kết thúc).',
      );
      return;
    }
    setDateError(null);
    onApplyFilter({ ...draft, from: customFrom, to: customTo });
  };

  const handleToggleCategory = (cat: string) => {
    const nextCategory = draft.category === cat ? '' : cat;
    onApplyFilter({ ...draft, category: nextCategory });
  };

  const handleToggleResult = (res: string) => {
    const nextResult = draft.result === res ? '' : res;
    onApplyFilter({ ...draft, result: nextResult });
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

  const hasNonDefaultFilter =
    draft.category !== '' ||
    draft.result !== '' ||
    searchQuery.trim() !== '' ||
    draft.from !== defaultPeriodDays(7).from ||
    draft.to !== defaultPeriodDays(7).to;

  return (
    <div className="sa-audit-filters flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs">
      {/* 1. Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon name="shield" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-fg">Bộ lọc nhật ký hoạt động</h2>
            <p className="text-xs text-fg-muted">
              Lọc theo thời gian, phân loại hoạt động và kết quả thực hiện
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasNonDefaultFilter && (
            <button
              type="button"
              onClick={() => {
                // A stale custom-date draft must not survive the reset.
                setShowCustomDate(false);
                setDateError(null);
                onReset();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg-secondary hover:bg-subtle hover:text-fg transition-colors cursor-pointer"
            >
              <Icon name="close" className="h-3 w-3" />
              <span>Đặt lại</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReload}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg-secondary hover:border-primary hover:text-primary hover:bg-subtle/50 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Icon
              name="refresh"
              className={`h-3.5 w-3.5 text-primary ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>{isLoading ? 'Đang tải…' : 'Tải lại'}</span>
          </button>
        </div>
      </div>

      {/* 2. Filter Controls Grid */}
      <div className="flex flex-col gap-4">
        {/* Row A: Thời gian ghi nhận */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-secondary">
            Thời gian ghi nhận
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {presets.map((preset) => {
              const active = !showCustomDate && isPresetActive(preset.range);
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleSelectPreset(preset.range)}
                  className={[
                    'inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                    active
                      ? 'bg-primary text-fg-on-action shadow-2xs'
                      : 'bg-subtle text-fg-secondary hover:bg-subtle/80 hover:text-fg border border-border/60',
                  ].join(' ')}
                >
                  {preset.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                // Opening the form starts from the period currently applied.
                if (!showCustomDate) {
                  setCustomFrom(draft.from);
                  setCustomTo(draft.to);
                  setDateError(null);
                }
                setShowCustomDate((prev) => !prev);
              }}
              className={[
                'inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                showCustomDate
                  ? 'border border-primary bg-primary-subtle text-primary'
                  : 'border border-border/60 bg-subtle text-fg-secondary hover:bg-subtle/80 hover:text-fg',
              ].join(' ')}
            >
              <span>Tùy chỉnh ngày</span>
              <Icon
                name="chevron"
                className={`h-3 w-3 transition-transform ${showCustomDate ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {/* Custom Date Form */}
          {showCustomDate && (
            <form
              onSubmit={handleCustomDateSubmit}
              className="mt-2 flex flex-wrap items-end gap-3 rounded-xl border border-primary/20 bg-primary-subtle/20 p-3.5 transition-all"
            >
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="audit-filter-from"
                  className="text-xs font-medium text-fg-secondary"
                >
                  Từ ngày (UTC)
                </label>
                <input
                  id="audit-filter-from"
                  type="date"
                  value={customFrom}
                  onChange={(e) => {
                    setCustomFrom(e.target.value);
                    setDateError(null);
                  }}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 shadow-xs hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="audit-filter-to" className="text-xs font-medium text-fg-secondary">
                  Đến ngày (UTC)
                </label>
                <input
                  id="audit-filter-to"
                  type="date"
                  value={customTo}
                  onChange={(e) => {
                    setCustomTo(e.target.value);
                    setDateError(null);
                  }}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 shadow-xs hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition"
                />
              </div>

              <Button type="submit" variant="primary" loading={isLoading} className="h-9 text-xs">
                Áp dụng ngày
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setCustomFrom(draft.from);
                  setCustomTo(draft.to);
                  setShowCustomDate(false);
                  setDateError(null);
                }}
                className="h-9 text-xs"
              >
                Hủy
              </Button>
            </form>
          )}
          {dateError && <p className="text-xs font-medium text-danger">{dateError}</p>}
        </div>

        {/* Row B: Nhóm loại hoạt động (Category) */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-secondary">
            Nhóm hoạt động
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onApplyFilter({ ...draft, category: '' })}
              className={[
                'inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                draft.category === ''
                  ? 'bg-primary text-fg-on-action shadow-2xs'
                  : 'bg-subtle text-fg-secondary hover:bg-subtle/80 hover:text-fg border border-border/60',
              ].join(' ')}
            >
              Tất cả hoạt động
            </button>

            {AUDIT_CATEGORIES.map((cat) => {
              const active = draft.category === cat;
              const cfg = AUDIT_CATEGORY_CONFIG[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleToggleCategory(cat)}
                  className={[
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                    active
                      ? 'border border-primary bg-primary-subtle text-primary font-semibold ring-1 ring-primary/30'
                      : 'border border-border/60 bg-subtle text-fg-secondary hover:bg-subtle/80 hover:text-fg',
                  ].join(' ')}
                >
                  <Icon
                    name={cfg.icon}
                    className={`h-3.5 w-3.5 ${active ? 'text-primary' : 'text-fg-muted'}`}
                  />
                  <span>{cfg.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row C: Kết quả thực hiện (Result) */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-secondary">
            Kết quả thực hiện
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onApplyFilter({ ...draft, result: '' })}
              className={[
                'inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                draft.result === ''
                  ? 'bg-primary text-fg-on-action shadow-2xs'
                  : 'bg-subtle text-fg-secondary hover:bg-subtle/80 hover:text-fg border border-border/60',
              ].join(' ')}
            >
              Tất cả kết quả
            </button>

            {AUDIT_RESULTS.map((res) => {
              const active = draft.result === res;
              const cfg = AUDIT_RESULT_CONFIG[res];
              return (
                <button
                  key={res}
                  type="button"
                  onClick={() => handleToggleResult(res)}
                  className={[
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                    active
                      ? cfg.activeClass
                      : 'border border-border/60 bg-subtle text-fg-secondary hover:bg-subtle/80 hover:text-fg',
                  ].join(' ')}
                >
                  <span className={`h-2 w-2 rounded-full ${cfg.dotColor}`} />
                  <span>{cfg.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row D: Live Search Bar */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-secondary">
            Tìm trong nhật ký
          </span>
          <div className="relative flex items-center">
            <div className="pointer-events-none absolute left-3 flex items-center text-fg-muted">
              <Icon name="compass" className="h-4 w-4" />
            </div>
            <input
              type="text"
              maxLength={200}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm mã hành động, loại tài nguyên, địa chỉ IP hoặc mã sự kiện..."
              className="h-10 w-full rounded-xl border border-border bg-subtle/40 pl-9 pr-9 text-xs text-fg placeholder:text-fg-muted focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary shadow-2xs transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-3 text-fg-muted hover:text-fg cursor-pointer"
                title="Xóa tìm kiếm"
              >
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. Active Filters & Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-fg-muted">Đang áp dụng:</span>

          {/* Date Chip */}
          <span className="inline-flex items-center gap-1 rounded-md bg-subtle border border-border/70 px-2.5 py-1 text-[11px] text-fg font-medium">
            <Icon name="events" className="h-3.5 w-3.5 text-primary" />
            <span>
              {formatDateDisplay(draft.from)} – {formatDateDisplay(draft.to)}
            </span>
          </span>

          {/* Category Chip */}
          {draft.category && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-primary-subtle border border-primary/30 px-2.5 py-1 text-[11px] text-primary font-medium">
              <span>{AUDIT_CATEGORY_CONFIG[draft.category as AuditCategory]?.label}</span>
              <button
                type="button"
                onClick={() => handleToggleCategory(draft.category)}
                className="hover:opacity-75 cursor-pointer"
                title="Bỏ lọc nhóm này"
                aria-label="Bỏ lọc nhóm này"
              >
                <Icon name="close" className="h-2.5 w-2.5" />
              </button>
            </span>
          )}

          {/* Result Chip */}
          {draft.result && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-subtle border border-border px-2.5 py-1 text-[11px] text-fg font-medium">
              <span
                className={`h-1.5 w-1.5 rounded-full ${AUDIT_RESULT_CONFIG[draft.result as AuditResult]?.dotColor}`}
              />
              <span>{AUDIT_RESULT_CONFIG[draft.result as AuditResult]?.label}</span>
              <button
                type="button"
                onClick={() => handleToggleResult(draft.result)}
                className="hover:opacity-75 cursor-pointer"
                title="Bỏ lọc kết quả này"
                aria-label="Bỏ lọc kết quả này"
              >
                <Icon name="close" className="h-2.5 w-2.5" />
              </button>
            </span>
          )}

          {/* Search Query Chip */}
          {searchQuery.trim() && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-subtle border border-border px-2.5 py-1 text-[11px] text-fg font-medium">
              <Icon name="search" className="h-3 w-3" />
              <span>&ldquo;{searchQuery}&rdquo;</span>
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="hover:opacity-75 cursor-pointer"
                title="Bỏ tìm kiếm"
                aria-label="Bỏ tìm kiếm"
              >
                <Icon name="close" className="h-2.5 w-2.5" />
              </button>
            </span>
          )}
        </div>

        {/* Results Counter */}
        {totalCount !== undefined && (
          <div className="text-caption text-fg-secondary">
            {filteredCount !== undefined && filteredCount !== totalCount ? (
              <span>
                Khớp <strong className="text-primary font-semibold">{filteredCount}</strong> /{' '}
                {totalCount} sự kiện
              </span>
            ) : (
              <span>
                Tổng theo bộ lọc: <strong className="text-fg font-semibold">{totalCount}</strong>{' '}
                hoạt động
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
