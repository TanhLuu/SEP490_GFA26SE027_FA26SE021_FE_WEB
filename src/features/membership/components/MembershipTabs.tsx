import { useId, useRef } from 'react';
import { Icon, type IconName } from '@/shared/ui';

/** Compact navigation shared by the Business membership journey. */
export function MembershipTabs({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly { key: string; label: string; icon?: IconName }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const prefix = useId();
  const container = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={container}
      role="tablist"
      aria-label={label}
      className="flex gap-1 overflow-x-auto border-b border-border"
    >
      {items.map((item, index) => (
        <button
          key={item.key}
          id={`${prefix}-${item.key}`}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          tabIndex={value === item.key ? 0 : -1}
          className={`shrink-0 border-b-2 px-4 py-3 text-body font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${value === item.key ? 'border-primary text-primary' : 'border-transparent text-fg-secondary hover:bg-subtle hover:text-fg'}`}
          onClick={() => onChange(item.key)}
          onKeyDown={(event) => {
            const next =
              event.key === 'ArrowRight'
                ? (index + 1) % items.length
                : event.key === 'ArrowLeft'
                  ? (index + items.length - 1) % items.length
                  : event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? items.length - 1
                      : null;
            if (next === null) return;
            const target = items[next];
            if (!target) return;
            event.preventDefault();
            onChange(target.key);
            container.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
          }}
        >
          {item.icon ? <Icon name={item.icon} className="h-4 w-4 shrink-0" /> : null}
          {item.label}
        </button>
      ))}
    </div>
  );
}
