import { useId, type ReactNode } from 'react';
import { AuthBrandPanel } from './AuthBrandPanel';

export interface AuthCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Frame for every auth step: a single focused card on small screens, a two-column card with the
 * BizConnect brand panel from `lg` up.
 */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  const headingId = useId();
  return (
    <div className="grid w-full max-w-md overflow-hidden rounded-xl border border-border bg-surface shadow-card sm:max-w-xl lg:max-w-5xl lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:shadow-overlay">
      <AuthBrandPanel />
      <section aria-labelledby={headingId} className="p-6 sm:p-10 lg:px-12 lg:py-10">
        <h1 id={headingId} className="text-h2 text-fg">
          {title}
        </h1>
        {description ? <p className="mt-2 text-body text-fg-secondary">{description}</p> : null}
        <div className="mt-6">{children}</div>
        {footer ? (
          <div className="mt-6 border-t border-border pt-5 text-center text-body text-fg-secondary">
            {footer}
          </div>
        ) : null}
      </section>
    </div>
  );
}
