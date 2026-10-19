export interface FilterChipOption {
  value: string;
  label: string;
}

export interface FilterChipsProps {
  /** Names the group for assistive technology and is shown before the chips. */
  label: string;
  options: readonly FilterChipOption[];
  value: string;
  onChange: (value: string) => void;
}

/** One-tap filter: every option is visible and the chosen one is pressed (single choice). */
export function FilterChips({ label, options, value, onChange }: FilterChipsProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span aria-hidden="true" className="mr-1 text-body text-fg-muted">
        {label}
      </span>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value || 'all'}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={[
              'inline-flex h-9 items-center rounded-pill border px-3.5 text-body transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
              selected
                ? 'border-primary bg-primary font-semibold text-fg-on-action'
                : 'border-border-strong bg-surface text-fg hover:border-primary/50 hover:bg-primary-subtle',
            ].join(' ')}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
