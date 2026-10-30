import { useId, type ReactNode } from 'react';
import { Icon, type IconName } from '@/shared/ui';

export interface SettingsCardProps {
  icon: IconName;
  title: string;
  description?: ReactNode;
  /** Optional control aligned with the title (for example an Edit button). */
  action?: ReactNode;
  children: ReactNode;
}

/** One titled section of the account pages; the heading labels the region for assistive tech. */
export function SettingsCard({ icon, title, description, action, children }: SettingsCardProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="bizconnect-card flex min-w-0 w-full flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-subtle text-primary">
            <Icon name={icon} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 id={headingId} className="text-title text-fg">
              {title}
            </h2>
            {description ? (
              <div className="mt-1 text-body text-fg-secondary">{description}</div>
            ) : null}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
