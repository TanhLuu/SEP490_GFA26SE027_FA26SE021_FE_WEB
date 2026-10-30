import { Link } from 'react-router';

const selected = 'border-primary bg-primary-subtle text-primary';
const idle = 'border-transparent text-fg-secondary hover:bg-subtle hover:text-fg';

export function SectionTabs({
  label,
  items,
}: {
  label: string;
  items: readonly { to: string; label: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1 border-b border-border pb-2">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          aria-current={item.active ? 'page' : undefined}
          className={`rounded-lg border px-4 py-2 text-body font-medium ${item.active ? selected : idle}`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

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
