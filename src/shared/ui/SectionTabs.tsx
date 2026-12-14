/** Status filters, not separate tab panels; each selection re-queries the complete server list. */
export function StatusTabs<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-border bg-subtle p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-md px-3 py-1.5 text-body transition-colors focus-visible:outline-primary ${
            value === option.value
              ? 'bg-surface font-medium text-primary shadow-xs'
              : 'text-fg-secondary hover:text-fg'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
