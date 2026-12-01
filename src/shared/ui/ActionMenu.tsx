import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from './Icon';

export interface ActionMenuItem {
  key: string;
  label: string;
  tone?: 'default' | 'warning' | 'danger';
  disabled?: boolean;
  onSelect: () => void;
}

const TONES: Record<NonNullable<ActionMenuItem['tone']>, string> = {
  default: 'text-fg hover:bg-subtle',
  warning: 'text-warning hover:bg-warning/10',
  danger: 'text-danger hover:bg-danger/10',
};

/** A button that opens a short list of less frequent (often risky) actions. */
export function ActionMenu({
  label = 'Thao tác',
  items,
  compact = false,
}: {
  label?: string;
  items: readonly ActionMenuItem[];
  /** Icon-only trigger for table rows, where the column header already names the actions. */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    root.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      setOpen(false);
      root.current?.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')?.focus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const options = Array.from(
      root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [],
    );
    const index = options.indexOf(document.activeElement as HTMLButtonElement);
    const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
    options[next]?.focus();
  }

  if (items.length === 0) return null;
  return (
    <div ref={root} className="relative" onKeyDown={onKeyDown}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
        className={
          compact
            ? `inline-grid size-8 place-items-center rounded-lg text-fg-secondary transition-colors hover:bg-subtle hover:text-fg ${open ? 'bg-subtle text-fg' : ''}`
            : 'inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-border bg-surface px-3.5 text-sm font-semibold text-fg transition-colors hover:bg-subtle'
        }
      >
        {compact ? (
          <Icon name="more" className="h-[18px] w-[18px]" />
        ) : (
          <>
            {label}
            <Icon
              name="chevron"
              className={`h-4 w-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
            />
          </>
        )}
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className="absolute top-full right-0 z-30 mt-1.5 flex min-w-56 flex-col gap-0.5 rounded-[12px] border border-border bg-surface p-1 shadow-lg"
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={`flex min-h-9 items-center rounded-lg px-3 text-left text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${TONES[item.tone ?? 'default']}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
