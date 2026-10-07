export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const BORDER: Record<StatusTone, string> = {
  success: 'border-success',
  warning: 'border-warning',
  danger: 'border-danger',
  info: 'border-info',
  neutral: 'border-border-strong',
};

const DOT: Record<StatusTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  neutral: 'bg-fg-muted',
};

/**
 * Status pill. Tone colors only the border and dot; the label stays in body text color (AA
 * contrast) and always carries the meaning, so color is never the only signal.
 */
export function StatusBadge({ label, tone }: { label: string; tone: StatusTone }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border bg-surface px-2.5 py-0.5 text-caption font-semibold text-fg ${BORDER[tone]}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-pill ${DOT[tone]}`} />
      {label}
    </span>
  );
}
