import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { useFillPageArea } from '@/shared/hooks/useFillPageArea';

/**
 * Takes the rest of the page area on desktop, so the page does not scroll; its children lay out
 * inside with `h-full` and scroll in their own panels.
 */
export function FillPageArea({
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  const area = useFillPageArea<HTMLDivElement>('exact');
  return (
    <div ref={area} className={`min-h-0 min-w-0 ${className}`} {...rest}>
      {children}
    </div>
  );
}

/** Card whose heading stays put while its body scrolls; fills the height its parent gives it. */
export function ScrollPanel({
  id,
  title,
  description,
  actions,
  pinned,
  children,
  className = '',
  bodyClassName = 'p-5',
}: {
  /** Target of a link to this panel. */
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Stays between the heading and the scrolling body (for example a fixed entry above a list). */
  pinned?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Padding of the scrolling body; tables use `p-0`. */
  bodyClassName?: string;
}) {
  const headingId = useId();
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[14px] border border-border bg-surface ${className}`}
    >
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <h2 id={headingId} className="text-base font-semibold text-fg">
            {title}
          </h2>
          {description ? (
            <div className="mt-0.5 text-[13px] text-fg-secondary">{description}</div>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      {pinned ? <div className="shrink-0 border-b border-border p-2">{pinned}</div> : null}
      <div className={`min-h-0 flex-1 overflow-auto [scrollbar-width:thin] ${bodyClassName}`}>
        {children}
      </div>
    </section>
  );
}
