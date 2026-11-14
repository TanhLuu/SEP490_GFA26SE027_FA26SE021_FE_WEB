import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { getDialogPortalTarget } from '@/shared/ui/dialogPortal';
import { platformApi, platformErrorMessage } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, ErrorBlock, LoadingBlock } from '@/shared/ui';
import { PlanVersionPrice } from './PlanVersionSummary';
import { PlanVersionBenefits } from './PlanVersionBenefits';

interface PlanDetailsProps {
  planId: string;
  planName: string;
  planVersionId?: string;
  label?: string;
}

function PlanDetailsDialog({
  planId,
  planName,
  planVersionId,
  onClose,
}: PlanDetailsProps & { onClose: () => void }) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const backdropPointerRef = useRef(false);
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.getPlan(planId, signal),
    [planId],
  );
  const resource = useAsyncResource(loader);
  const versions =
    resource.data?.versions.filter(
      (version) => !planVersionId || version.planVersionId === planVersionId,
    ) ?? [];

  function handleBackdropPointerDown(event: PointerEvent<HTMLDivElement>) {
    backdropPointerRef.current = event.target === event.currentTarget;
  }

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && backdropPointerRef.current) onClose();
    backdropPointerRef.current = false;
  }

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const controls = Array.from(
        panel.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex="0"]',
        ) ?? [],
      );
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-inverse/60 p-4"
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
        className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface p-5 shadow-overlay"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-title text-fg">
            Chi tiết gói {resource.data?.name ?? planName}
          </h2>
          <Button ref={closeButton} variant="outline" onClick={onClose}>
            Đóng
          </Button>
        </div>
        {resource.status === 'error' ? (
          <ErrorBlock
            error={resource.error}
            message={platformErrorMessage(resource.error)}
            onRetry={resource.reload}
          />
        ) : resource.status === 'loading' ? (
          <LoadingBlock label="Đang tải chi tiết gói…" />
        ) : (
          <div className="space-y-5">
            {resource.data.description ? (
              <p className="text-body text-fg-secondary">{resource.data.description}</p>
            ) : null}
            {versions.length ? (
              versions.map((version) => (
                <section
                  key={version.planVersionId}
                  className="space-y-4 border-b border-border pb-4 last:border-0"
                >
                  <PlanVersionPrice version={version} />
                  <PlanVersionBenefits version={version} />
                </section>
              ))
            ) : (
              <p className="text-body text-fg-secondary">Chưa tải được phiên bản gói này.</p>
            )}
          </div>
        )}
      </div>
    </div>,
    getDialogPortalTarget(),
  );
}

/** Opens a read-only popup without changing location, choosing a plan or starting payment. */
export function PlanDetailsButton({ label = 'Xem chi tiết gói', ...props }: PlanDetailsProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {label}
      </Button>
      {open ? <PlanDetailsDialog {...props} onClose={close} /> : null}
    </>
  );
}
