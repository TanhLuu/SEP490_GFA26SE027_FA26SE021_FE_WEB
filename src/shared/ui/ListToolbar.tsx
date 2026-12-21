import type { ReactNode } from 'react';
import { useFillPageArea } from '@/shared/hooks/useFillPageArea';
import { Icon, type IconName } from './Icon';

/**
 * White list card: toolbar, table and footer share one frame. Its table region (`LIST_SCROLL`)
 * scrolls; everything else keeps its height.
 */
export function ListPanel({
  label,
  className = '',
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  // The table region scrolls inside the card; the page itself does not.
  const panel = useFillPageArea<HTMLElement>('max');
  return (
    <section
      ref={panel}
      aria-label={label}
      className={`list-panel flex min-w-0 flex-col overflow-hidden rounded-[14px] border border-border bg-surface ${className}`}
    >
      {children}
    </section>
  );
}

/** The scrolling table region inside a `ListPanel`; pair it with the sticky `LIST_TH` header. */
export const LIST_SCROLL = 'list-scroll min-h-0 flex-1 overflow-auto [scrollbar-width:thin]';

/** One row of search and filters at the top of a list card. */
export function ListToolbar({ children }: { children: ReactNode }) {
  return (
    <div className="list-toolbar flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
      {children}
    </div>
  );
}

export function SearchInput({
  label,
  value,
  onChange,
  placeholder = label,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
}) {
  return (
    <label className="relative flex min-w-[220px] flex-[1_1_260px] items-center">
      <span className="sr-only">{label}</span>
      <Icon name="search" className="pointer-events-none absolute left-3 h-4 w-4 text-fg-muted" />
      <input
        type="search"
        aria-label={label}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-[10px] border border-border bg-surface pr-3 pl-9 text-sm text-fg placeholder:text-fg-muted hover:border-border-strong focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
      />
    </label>
  );
}

export type FilterOption = readonly [value: string, label: string];

/** Pill select: the visible label sits inside the control, so a filter row stays one line high. */
export function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly FilterOption[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-surface pr-1.5 pl-3 text-[13.5px] text-fg-secondary hover:border-border-strong focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 max-w-56 cursor-pointer rounded-md border-0! bg-transparent! py-0 pr-1 pl-0 text-[13.5px] font-semibold text-fg outline-none! focus:outline-none!"
      >
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Text button that resets every filter of a list. */
export function ClearFiltersButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 items-center rounded-lg px-2.5 text-[13.5px] font-semibold text-primary hover:bg-primary-subtle"
    >
      Xóa lọc
    </button>
  );
}

/** Header cell style shared by SA list tables; it stays at the top of the scrolling table region. */
export const LIST_TH =
  'sticky top-0 z-[1] bg-subtle px-4 py-2.5 text-left text-[12.5px] font-semibold whitespace-nowrap text-fg-secondary shadow-[inset_0_-1px_0_var(--color-border)]';
/** Body cell style shared by SA list tables. */
export const LIST_TD = 'border-b border-border px-4 py-3 align-middle text-sm text-fg';

/** 32px icon-only row action; the accessible name comes from `label`. */
export function RowIconButton({
  icon,
  label,
  onClick,
  disabled,
  tone = 'default',
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-grid size-8 min-h-8! place-items-center rounded-lg text-fg-secondary transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        tone === 'danger' ? 'hover:bg-danger/10 hover:text-danger' : 'hover:bg-subtle hover:text-fg'
      }`}
    >
      <Icon name={icon} className="h-[17px] w-[17px]" />
    </button>
  );
}

/** Accessible on/off switch for an item's active state. */
export function StatusSwitch({
  checked,
  label,
  onChange,
  disabled,
}: {
  checked: boolean;
  label: string;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-6 min-h-6! w-10 shrink-0 items-center rounded-full! transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? 'bg-primary' : 'bg-border-strong'
      }`}
    >
      <span
        className={`absolute top-[3px] size-[18px] rounded-full bg-white shadow-sm transition-[left] motion-reduce:transition-none ${
          checked ? 'left-[19px]' : 'left-[3px]'
        }`}
      />
    </button>
  );
}

/** Previous/next page arrow shared by list footers. */
export function PageStepButton({
  direction,
  disabled,
  onClick,
}: {
  direction: 'previous' | 'next';
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={direction === 'previous' ? 'Trang trước' : 'Trang sau'}
      disabled={disabled}
      onClick={onClick}
      className="inline-grid size-9 min-h-9! place-items-center rounded-[var(--list-control-radius,9px)]! border border-border bg-surface text-fg hover:bg-subtle disabled:cursor-not-allowed disabled:text-fg-muted disabled:hover:bg-surface"
    >
      <Icon name={direction === 'previous' ? 'chevronLeft' : 'chevronRight'} className="h-4 w-4" />
    </button>
  );
}

/**
 * Single-choice filter shown as underline tabs at the top of a list card. Buttons are pressed
 * toggles (not ARIA tabs): they filter one list instead of switching panels.
 */
export function FilterTabs({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly FilterOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="filter-tabs flex flex-wrap gap-x-1 border-b border-border px-3"
    >
      {options.map(([optionValue, optionLabel]) => {
        const selected = optionValue === value;
        return (
          <button
            key={optionValue || 'all'}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(optionValue)}
            className={`-mb-px h-11 min-h-[var(--filter-tab-height,2.75rem)]! shrink-0 rounded-[var(--filter-tab-radius,0)]! border-b-2 px-2.5 text-sm whitespace-nowrap transition-colors ${
              selected
                ? 'border-primary font-semibold text-primary'
                : 'border-transparent font-medium text-fg-secondary hover:text-fg'
            }`}
          >
            {optionLabel}
          </button>
        );
      })}
    </div>
  );
}

const PAGE_SIZES = [20, 30, 40, 50] as const;

/** Rows per page; the table region scrolls when the rows exceed the card. */
export function PageSizeSelect({
  value,
  onChange,
}: {
  value: number;
  onChange: (size: number) => void;
}) {
  return (
    <label className="inline-flex items-center gap-1.5">
      Số dòng
      <select
        aria-label="Số dòng mỗi trang"
        className="h-9 rounded-[var(--list-control-radius,9px)]! border! border-border! bg-surface! px-2 text-[13.5px] font-semibold text-fg"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {PAGE_SIZES.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
