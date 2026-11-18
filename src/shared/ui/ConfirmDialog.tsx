import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { getDialogPortalTarget } from './dialogPortal';
import { Button } from './Button';
import { Icon } from './Icon';
import type { ButtonVariant } from './buttonStyles';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  /** Extra content inside the form (for example a password or reason field). */
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: ButtonVariant;
  /** While true the dialog cannot be dismissed and the confirm button shows a spinner. */
  busy?: boolean;
  confirmDisabled?: boolean;
  /** Dialog width size. Defaults to 'md' (or 'lg' when children are provided). */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onConfirm: () => void;
  onCancel: () => void;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal confirmation for destructive or session-ending actions. Focus moves into the dialog (first
 * field, otherwise the safe Cancel button), stays trapped while open, Escape cancels, and focus
 * returns to the element that opened it.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = 'Hủy',
  confirmVariant = 'danger',
  busy = false,
  confirmDisabled = false,
  size,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const busyRef = useRef(busy);
  const cancelHandler = useRef(onCancel);

  useEffect(() => {
    busyRef.current = busy;
    cancelHandler.current = onCancel;
  }, [busy, onCancel]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const firstField = panelRef.current?.querySelector<HTMLElement>('input, select, textarea');
    (firstField ?? cancelRef.current)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busyRef.current) {
        event.preventDefault();
        cancelHandler.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previous?.focus();
    };
  }, [open]);

  if (!open) return null;

  // Association theme tokens are scoped to the workspace. Keep dialogs inside that scope so
  // dark mode and association branding resolve the same semantic colors as the page underneath.
  const portalTarget = getDialogPortalTarget();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!busy && !confirmDisabled) onConfirm();
  }

  const maxWidthClass =
    size === 'sm'
      ? 'max-w-sm'
      : size === 'md'
        ? 'max-w-md'
        : size === 'lg'
          ? 'max-w-2xl'
          : size === 'xl'
            ? 'max-w-4xl'
            : children
              ? 'max-w-xl'
              : 'max-w-md';

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-inverse/60 p-4 sm:items-center">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={`management-dialog max-h-[calc(100dvh-2rem)] w-full ${maxWidthClass} overflow-y-auto overscroll-contain rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xl sm:p-6 no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
      >
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="management-dialog-header flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-lg font-bold text-slate-900 flex-1">
              {title}
            </h2>
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              aria-label="Đóng"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:cursor-not-allowed -mr-1.5 -mt-1.5 cursor-pointer shrink-0"
            >
              <Icon name="close" className="h-5 w-5" />
            </button>
          </div>
          {description || children ? (
            <div className="management-dialog-body flex flex-col gap-4">
              {description ? (
                <div id={descriptionId} className="text-sm text-slate-600 leading-relaxed space-y-2">
                  {description}
                </div>
              ) : null}
              {children}
            </div>
          ) : null}
          <div className="management-dialog-footer mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button ref={cancelRef} variant="outline" disabled={busy} onClick={onCancel}>
              {cancelLabel}
            </Button>
            <Button
              type="submit"
              variant={confirmVariant}
              loading={busy}
              disabled={confirmDisabled}
            >
              {confirmLabel}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    portalTarget,
  );
}
