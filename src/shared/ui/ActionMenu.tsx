import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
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
const GAP = 6;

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
  const [place, setPlace] = useState<CSSProperties>();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();

  // The menu floats above the page (not inside a scrolling table), opening upwards when there is no room below.
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const button = trigger.current?.getBoundingClientRect();
      if (!button) return;
      const height = menu.current?.offsetHeight ?? 0;
      const below = window.innerHeight - button.bottom;
      const right = window.innerWidth - button.right;
      setPlace(
        below < height + GAP * 2 && button.top > below
          ? { bottom: window.innerHeight - button.top + GAP, right }
          : { top: button.bottom + GAP, right },
      );
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      setPlace(undefined);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !menu.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  useEffect(() => {
    // Focus once placed; preventScroll keeps a scrolling table where it is.
    if (place)
      menu.current
        ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
        ?.focus({ preventScroll: true });
  }, [place]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      setOpen(false);
      trigger.current?.focus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const options = Array.from(
      menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [],
    );
    const index = options.indexOf(document.activeElement as HTMLButtonElement);
    const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
    options[next]?.focus({ preventScroll: true });
  }

  if (items.length === 0) return null;
  return (
    <div ref={root} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={trigger}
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
      {open
        ? createPortal(
            <div
              ref={menu}
              id={menuId}
              role="menu"
              aria-label={label}
              style={{ ...place, visibility: place ? undefined : 'hidden' }}
              className="fixed z-40 flex min-w-56 flex-col gap-0.5 rounded-[12px] border border-border bg-surface p-1 shadow-lg"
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
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
