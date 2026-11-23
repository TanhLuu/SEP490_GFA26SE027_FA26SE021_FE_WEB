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
      className="flex w-full min-w-0 flex-col gap-4 rounded-[14px] border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary">
            <Icon name={icon} className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 id={headingId} className="text-base font-semibold text-fg">
              {title}
            </h2>
            {description ? (
              <div className="mt-0.5 text-[13.5px] text-fg-secondary">{description}</div>
            ) : null}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
