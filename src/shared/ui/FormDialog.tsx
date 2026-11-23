import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { getDialogPortalTarget } from './dialogPortal';

export interface FormDialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  /** The form itself, including its own submit/cancel buttons. */
  children: ReactNode;
  /** Optional actions that stay visible below a long read-only body. */
  footer?: ReactNode;
  /** While true the dialog cannot be dismissed (a request is in flight). */
  busy?: boolean;
  /** Long creation forms can keep the draft open when the backdrop is clicked. */
  dismissOnBackdrop?: boolean;
  /** Width size of the modal. Defaults to 'lg' (max-w-2xl). */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Optional styling hook for a feature-specific form layout. */
  className?: string;
  onClose: () => void;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal shell for create/edit forms. Focus moves to the first field, stays inside while open,
 * Escape or the backdrop closes it (unless busy), and focus returns to the opener.
 */
export function FormDialog({
  open,
  title,
  description,
  children,
  footer,
  busy = false,
  dismissOnBackdrop = true,
  size = 'lg',
  className = '',
  onClose,
}: FormDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  const backdropPointerRef = useRef(false);
  useEffect(() => {
    closeRef.current = onClose;
    busyRef.current = busy;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusables = () =>
      Array.from(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    (
      focusables().find((element) => element.matches('input, select, textarea')) ?? focusables()[0]
    )?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busyRef.current) closeRef.current();
      if (event.key !== 'Tab') return;
      const items = focusables();
      const first = items[0];
      const last = items.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);

  if (!open) return null;

  function handleBackdropPointerDown(event: PointerEvent<HTMLDivElement>) {
    backdropPointerRef.current = event.target === event.currentTarget;
  }

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    const shouldClose =
      event.target === event.currentTarget &&
      backdropPointerRef.current &&
      !busy &&
      dismissOnBackdrop;
    backdropPointerRef.current = false;
    if (shouldClose) onClose();
  }

  const maxWidthClass =
    size === 'sm'
      ? 'max-w-sm'
      : size === 'md'
        ? 'max-w-md'
        : size === 'xl'
          ? 'max-w-4xl'
          : 'max-w-2xl';

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onPointerDown={handleBackdropPointerDown}
      onPointerCancel={() => {
        backdropPointerRef.current = false;
      }}
      onClick={handleBackdropClick}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={`management-form-dialog flex w-full ${maxWidthClass} flex-col overflow-hidden border border-border bg-surface shadow-2xl max-h-[calc(100dvh-2rem)] rounded-2xl${className ? ` ${className}` : ''}`}
      >
        <div className="management-form-dialog-header flex items-start justify-between gap-4 border-b border-slate-200/80 px-6 py-4 bg-slate-50/50">
          <div className="flex-1 min-w-0">
            <h2 id={titleId} className="text-lg font-bold text-slate-900">
              {title}
            </h2>
            {description ? (
              <div id={descriptionId} className="mt-1 text-xs text-slate-500 leading-relaxed">
                {(() => {
                  if (typeof description === 'string' && description.length > 80) {
                    const firstDot = description.indexOf('. ');
                    if (firstDot > 20) {
                      const summary = description.slice(0, firstDot + 1);
                      const rest = description.slice(firstDot + 2);
                      return (
                        <div className="space-y-1.5 mt-1">
                          <p className="text-xs text-slate-600 font-medium">{summary}</p>
                          <details className="group rounded-lg border border-slate-200/70 bg-white/80 p-2 text-xs text-slate-500 transition-colors">
                            <summary className="cursor-pointer font-semibold text-slate-600 hover:text-blue-600 flex items-center justify-between select-none">
                              <span>Xem hướng dẫn chi tiết</span>
                              <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">
                                ▼
                              </span>
                            </summary>
                            <p className="mt-1.5 pt-1.5 border-t border-slate-100 leading-relaxed text-slate-600">
                              {rest}
                            </p>
                          </details>
                        </div>
                      );
                    }
                  }
                  return description;
                })()}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>
        <div className="management-form-dialog-body overflow-y-auto px-6 py-5 no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t border-border bg-surface px-6 py-4">{footer}</div>
        ) : null}
      </div>
    </div>,
    getDialogPortalTarget(),
  );
}
