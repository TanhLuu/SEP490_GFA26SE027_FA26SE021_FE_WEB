import type { ReactNode } from 'react';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const TONE_CLASSES: Record<AlertTone, string> = {
  info: 'border-info text-fg',
  success: 'border-success text-fg',
  warning: 'border-warning text-fg',
  danger: 'border-danger text-fg',
};

const TONE_ICON_CLASSES: Record<AlertTone, string> = {
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

// Tone is also conveyed by the visible title text, never by color alone.
const TONE_GLYPH: Record<AlertTone, string> = {
  info: 'i',
  success: '✓',
  warning: '!',
  danger: '!',
};

export interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}

export function Alert({ tone = 'info', title, children, action }: AlertProps) {
  // Errors interrupt (alert); confirmations and notices are announced politely (status).
  const role = tone === 'danger' ? 'alert' : 'status';
  return (
    <div
      role={role}
      className={`flex gap-3 rounded-md border border-l-4 bg-surface p-3 text-body ${TONE_CLASSES[tone]}`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill text-caption font-bold text-fg-on-action ${TONE_ICON_CLASSES[tone]}`}
      >
        {TONE_GLYPH[tone]}
      </span>
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-fg-secondary">{children}</div> : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </div>
  );
}
