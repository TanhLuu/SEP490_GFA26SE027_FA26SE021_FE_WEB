import type { ReactNode } from 'react';

export interface StatusPanelProps {
  /** Short code-like eyebrow (for example "403"); never the only message. */
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}

/** Full-width empty / error / placeholder state with an actionable recovery path. */
export function StatusPanel({ eyebrow, title, description, actions }: StatusPanelProps) {
  return (
    <section className="mx-auto flex w-full max-w-lg flex-col items-center rounded-lg border border-border bg-surface px-6 py-10 text-center shadow-card">
      {eyebrow ? <p className="text-caption font-semibold text-primary">{eyebrow}</p> : null}
      <h1 className="mt-2 text-h3 text-fg">{title}</h1>
      {description ? <div className="mt-2 text-body text-fg-secondary">{description}</div> : null}
      {actions ? <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div> : null}
    </section>
  );
}
