import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { getDialogPortalTarget } from './dialogPortal';
import { Icon } from './Icon';

/**
 * Full-height panel that slides in from the right edge, like the navigation sidebar on the left.
 * Clicking the backdrop or pressing Escape closes it; the page behind stays where it was.
 */
export function SideSheet({
  open,
  title,
  eyebrow,
  subtitle,
  onClose,
  footer,
  width = 'md',
  children,
}: {
  open: boolean;
  title: ReactNode;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  width?: 'md' | 'lg';
  children: ReactNode;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const backdropPointerRef = useRef(false);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    backdropPointerRef.current = event.target === event.currentTarget;
  }

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && backdropPointerRef.current) onClose();
    backdropPointerRef.current = false;
  }

  return createPortal(
    <div
      className="side-sheet fixed inset-0 z-50 flex justify-end"
      onPointerDown={handlePointerDown}
      onPointerCancel={() => {
        backdropPointerRef.current = false;
      }}
    >
      <div
        aria-hidden="true"
        className="side-sheet-backdrop absolute inset-0 bg-black/30 backdrop-blur-[1px]"
        onClick={handleBackdropClick}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`side-sheet-panel relative flex h-dvh w-full flex-col border-l border-border bg-surface shadow-2xl outline-none ${width === 'lg' ? 'max-w-[36rem]' : 'max-w-[30rem]'}`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-6 py-5">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="text-[11px] font-semibold tracking-[0.08em] text-fg-muted uppercase">
                {eyebrow}
              </p>
            ) : null}
            <h2 id={titleId} className="mt-0.5 text-[17px] leading-6 font-semibold text-fg">
              {title}
            </h2>
            {subtitle ? <div className="mt-1 text-[13px] text-fg-secondary">{subtitle}</div> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="inline-grid size-9 shrink-0 place-items-center rounded-lg text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
          >
            <Icon name="close" className="h-[18px] w-[18px]" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 [scrollbar-width:thin]">
          {children}
        </div>
        {footer ? <footer className="border-t border-border px-6 py-4">{footer}</footer> : null}
      </div>
    </div>,
    getDialogPortalTarget(),
  );
}
