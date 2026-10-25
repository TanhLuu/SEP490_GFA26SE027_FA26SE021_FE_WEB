import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

/** A desktop list and its selected record stay visible together. */
export function RecordPreviewLayout({
  children,
  preview,
}: {
  children: ReactNode;
  preview?: ReactNode;
}) {
  return (
    <div className={preview ? 'grid items-start gap-5 xl:grid-cols-3' : 'min-w-0'}>
      <div className={preview ? 'min-w-0 xl:col-span-2' : 'min-w-0'}>{children}</div>
      {preview ? (
        <div className="min-w-0 xl:sticky xl:top-2 xl:max-h-[calc(100dvh-5rem)] xl:overflow-y-auto">
          {preview}
        </div>
      ) : null}
    </div>
  );
}

export function RecordPreview({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const close = useRef<HTMLButtonElement>(null);
  const region = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = region.current;
    close.current?.focus({ preventScroll: true });
    return () => {
      // Changing selection/filter must not pull focus back to the previous record.
      if (
        previous?.isConnected &&
        (panel?.contains(document.activeElement) || document.activeElement === document.body)
      )
        previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <section
      ref={region}
      aria-labelledby={titleId}
      className="rounded-xl border border-border bg-surface shadow-card"
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 rounded-t-xl border-b border-border bg-surface p-4">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-title font-semibold text-fg">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 break-words text-sm font-medium text-fg-secondary">{subtitle}</p>
          ) : null}
        </div>
        <Button ref={close} variant="ghost" aria-label="Đóng hồ sơ chi tiết" onClick={onClose}>
          <Icon name="close" className="h-4 w-4" />
        </Button>
      </header>
      <div className="space-y-5 p-4 [&_dl]:grid-cols-1">{children}</div>
    </section>
  );
}
