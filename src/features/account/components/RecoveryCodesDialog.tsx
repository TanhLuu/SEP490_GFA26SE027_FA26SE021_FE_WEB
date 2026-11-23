import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { RecoveryCodesPanel } from '@/features/auth';
import { Alert } from '@/shared/ui';
import { getDialogPortalTarget } from '@/shared/ui/dialogPortal';
import type { MfaRecoveryDto } from '../model/types';

/** One-time secret result. Never fetched again, persisted, or logged. The explicit
 * acknowledgement in RecoveryCodesPanel closes it and discards the codes from state. */
export function RecoveryCodesDialog({
  result,
  onDone,
}: {
  result: MfaRecoveryDto;
  onDone: () => void;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    title.current?.focus();
    function trapFocus(event: KeyboardEvent) {
      // Codes disappear permanently on dismissal; use the explicit saved-codes action.
      if (event.key === 'Escape') event.preventDefault();
      if (event.key !== 'Tab' || !panel.current) return;
      const controls = [
        ...panel.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled])',
        ),
      ];
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === title.current)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener('keydown', trapFocus);
    return () => {
      document.removeEventListener('keydown', trapFocus);
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse/60 p-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-overlay"
      >
        <h2
          ref={title}
          id={titleId}
          tabIndex={-1}
          className="shrink-0 border-b border-border px-4 py-3 text-title text-fg sm:px-6"
        >
          Mã khôi phục mới
        </h2>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {result.requiresReauthentication ? (
            <div className="mb-3">
              <Alert tone="info">
                Sau khi lưu mã, bạn sẽ được đăng xuất để đăng nhập lại bằng xác thực hai lớp.
              </Alert>
            </div>
          ) : null}
          <RecoveryCodesPanel codes={result.recoveryCodes} continuing={false} onContinue={onDone} />
        </div>
      </div>
    </div>,
    getDialogPortalTarget(),
  );
}
