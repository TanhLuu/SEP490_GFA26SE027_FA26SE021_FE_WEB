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
import { Check, X } from 'lucide-react';
import { getDialogPortalTarget } from '@/shared/ui/dialogPortal';
import { platformApi, platformErrorMessage, type PlanVersionDetail } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, ErrorBlock, LoadingBlock } from '@/shared/ui';
import { PlanVersionPrice } from './PlanVersionSummary';

interface PlanDetailsProps {
  planId: string;
  planName: string;
  planVersionId?: string;
  label?: string;
  /** When given, the dialog footer offers choosing this version as well as closing. */
  onChoose?: () => void;
  chooseBusy?: boolean;
}

/** Benefits, quotas and AI models of one version, laid out to be scanned rather than read. */
function PlanVersionDetails({ version }: { version: PlanVersionDetail }) {
  return (
    <div className="space-y-5">
      <section>
        <h3 className="text-caption font-semibold uppercase text-fg-muted">Quyền lợi</h3>
        {version.features.length ? (
          <ul className="mt-2 grid gap-x-4 gap-y-2 text-body text-fg sm:grid-cols-2">
            {version.features.map((feature) => (
              <li key={feature.featureId} className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                <span>{feature.name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-body text-fg-secondary">Chưa có quyền lợi bổ sung.</p>
        )}
      </section>
      <section>
        <h3 className="text-caption font-semibold uppercase text-fg-muted">Hạn mức</h3>
        {version.quotas.length ? (
          <dl className="mt-2 divide-y divide-border rounded-lg border border-border">
            {version.quotas.map((quota) => (
              <div
                key={quota.quotaId}
                className="flex items-baseline justify-between gap-4 px-3 py-2"
              >
                <dt className="text-body text-fg-secondary">{quota.name}</dt>
                <dd className="shrink-0 text-body font-semibold text-fg">
                  {quota.limitValue.toLocaleString('vi-VN')} {quota.unit}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-1 text-body text-fg-secondary">Gói chưa khai báo hạn mức.</p>
        )}
      </section>
      {version.aiModels?.length ? (
        <section>
          <h3 className="text-caption font-semibold uppercase text-fg-muted">
            Model AI theo thứ tự ưu tiên
          </h3>
          <ol className="mt-2 flex flex-wrap gap-2">
            {version.aiModels.map((model, index) => (
              <li
                key={`${model.providerCode}/${model.modelCode}`}
                className="rounded-full border border-border bg-subtle px-3 py-1 text-caption text-fg"
              >
                {index + 1}. {model.modelCode}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}

function PlanDetailsDialog({
  planId,
  planName,
  planVersionId,
  onChoose,
  chooseBusy = false,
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
  const single = versions.length === 1 ? versions[0] : undefined;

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
        className="flex max-h-[calc(100dvh-4rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-overlay"
      >
        {/* Header and footer stay put; only the details between them scroll. */}
        <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div className="min-w-0 space-y-2">
            <h2 id={titleId} className="text-title text-fg">
              {resource.data?.name ?? planName}
            </h2>
            {resource.data?.description ? (
              <p className="text-body text-fg-secondary">{resource.data.description}</p>
            ) : null}
            {single ? <PlanVersionPrice version={single} /> : null}
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg focus-visible:outline-2 focus-visible:outline-focus"
          >
            <X aria-hidden className="size-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
          {resource.status === 'error' ? (
            <ErrorBlock
              error={resource.error}
              message={platformErrorMessage(resource.error)}
              onRetry={resource.reload}
            />
          ) : resource.status === 'loading' ? (
            <LoadingBlock label="Đang tải chi tiết gói…" />
          ) : versions.length ? (
            <div className="space-y-6">
              {versions.map((version) => (
                <div key={version.planVersionId} className="space-y-4">
                  {single ? null : <PlanVersionPrice version={version} />}
                  <PlanVersionDetails version={version} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-body text-fg-secondary">Chưa tải được phiên bản gói này.</p>
          )}
        </div>
        <footer className="flex justify-end gap-2 border-t border-border px-6 py-4">
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          {onChoose ? (
            <Button
              disabled={chooseBusy}
              onClick={() => {
                onClose();
                onChoose();
              }}
            >
              {chooseBusy ? 'Đang ghi nhận…' : 'Chọn gói này'}
            </Button>
          ) : null}
        </footer>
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
