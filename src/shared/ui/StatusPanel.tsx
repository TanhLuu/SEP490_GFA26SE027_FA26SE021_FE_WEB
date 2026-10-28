import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export interface StatusPanelProps {
  /** Decorative icon shown in a tinted circle above the title. */
  icon?: IconName;
  /** Short code-like eyebrow (for example "403"); never the only message. */
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}

/** Full-width empty / error / placeholder state with an actionable recovery path. */
export function StatusPanel({ icon, eyebrow, title, description, actions }: StatusPanelProps) {
  return (
    <section className="bizconnect-card mx-auto flex w-full max-w-lg flex-col items-center rounded-xl border border-border bg-surface px-6 py-12 text-center shadow-card sm:px-10">
      {icon ? (
        <span className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-pill bg-primary-subtle text-primary ring-8 ring-primary-subtle/50">
          <Icon name={icon} className="h-7 w-7" />
        </span>
      ) : null}
      {eyebrow ? (
        <p className="text-caption font-semibold tracking-wide text-primary uppercase">{eyebrow}</p>
      ) : null}
      <h1 className="mt-2 text-h3 text-balance text-fg">{title}</h1>
      {description ? (
        <div className="mt-2 max-w-sm text-body text-fg-secondary">{description}</div>
      ) : null}
      {actions ? <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div> : null}
    </section>
  );
}
