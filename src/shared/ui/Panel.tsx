import { useId, type ReactNode } from 'react';

export interface PanelProps {
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Removes inner padding (for edge-to-edge tables). */
  flush?: boolean;
}

/** Bordered content section; its heading labels the region for assistive technology. */
export function Panel({
  title,
  description,
  actions,
  children,
  flush = false,
  className = '',
}: PanelProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={title ? headingId : undefined}
      className={`bizconnect-card flex min-w-0 flex-col rounded-xl border border-border bg-surface shadow-card${className ? ` ${className}` : ''}`}
    >
      {title || actions ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            {title ? (
              <h2 id={headingId} className="text-title text-fg">
                {title}
              </h2>
            ) : null}
            {description ? (
              <div className="mt-0.5 text-body text-fg-secondary">{description}</div>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={flush ? 'min-w-0' : 'flex min-w-0 flex-col gap-4 p-5'}>{children}</div>
    </section>
  );
}
