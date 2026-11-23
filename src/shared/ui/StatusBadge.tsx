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

const PULSE: Record<StatusTone, string> = {
  success: 'status-badge-dot-pulse-success',
  warning: 'status-badge-dot-pulse-warning',
  danger: 'status-badge-dot-pulse-danger',
  info: 'status-badge-dot-pulse-info',
  neutral: 'status-badge-dot-pulse-neutral',
};

/**
 * Status pill. Tone colors only the border and dot; the label stays in body text color (AA
 * contrast) and always carries the meaning, so color is never the only signal.
 */
export function StatusBadge({
  label,
  tone,
  pulse = false,
}: {
  label: string;
  tone: StatusTone;
  pulse?: boolean;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border bg-surface px-2.5 py-0.5 text-caption font-semibold text-fg ${BORDER[tone]}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-pill ${DOT[tone]} ${pulse ? `status-badge-dot-pulse ${PULSE[tone]}` : ''}`}
      />
      {label}
    </span>
  );
}
