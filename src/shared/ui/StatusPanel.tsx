import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export interface StatusPanelProps {
  /** Decorative icon shown in a tile above the title. */
  icon?: IconName;
  /** Short code-like eyebrow (for example "403"); never the only message. */
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}

/**
 * Empty / error / placeholder state inside a page, with an actionable recovery path. Same icon tile and type as the
 * full error screens (ErrorScreen); a numeric eyebrow reads as an error code.
 */
export function StatusPanel({ icon, eyebrow, title, description, actions }: StatusPanelProps) {
  const code = eyebrow && /^\d{3}$/.test(eyebrow) ? eyebrow : null;
  return (
    <section className="bizconnect-card mx-auto flex w-full max-w-lg flex-col items-center rounded-xl border border-border bg-surface px-6 py-12 text-center shadow-card sm:px-10">
      {icon ? (
        <span className="mb-5 inline-flex size-14 items-center justify-center rounded-[18px] border border-border bg-primary-subtle text-primary">
          <Icon name={icon} className="size-7" />
        </span>
      ) : null}
      {eyebrow ? (
        <p className="text-caption font-semibold tracking-wide text-primary uppercase">
          {code ? `Mã lỗi ${code}` : eyebrow}
        </p>
      ) : null}
      <h1 className="mt-2 text-h3 text-balance text-fg">{title}</h1>
      {description ? (
        <div className="mt-2 max-w-sm text-body text-pretty text-fg-secondary">{description}</div>
      ) : null}
      {actions ? <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div> : null}
    </section>
  );
}
