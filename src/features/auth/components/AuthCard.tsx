import { useId, type ReactNode } from 'react';

export interface AuthCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-card sm:p-8"
    >
      <h1 id={headingId} className="text-h2 text-fg">
        {title}
      </h1>
      {description ? <p className="mt-2 text-body text-fg-secondary">{description}</p> : null}
      <div className="mt-6">{children}</div>
      {footer ? (
        <div className="mt-6 border-t border-border pt-4 text-center text-body text-fg-secondary">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
