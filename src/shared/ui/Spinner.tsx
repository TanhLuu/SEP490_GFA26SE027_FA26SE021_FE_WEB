export interface SpinnerProps {
  size?: 'sm' | 'md';
  /** Accessible label; omit when the spinner sits inside an element that already announces busy state. */
  label?: string;
}

export function Spinner({ size = 'md', label }: SpinnerProps) {
  const dimension = size === 'sm' ? 'h-4 w-4 border-2' : 'h-6 w-6 border-2';
  return (
    <span
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-block animate-spin rounded-pill border-current border-r-transparent ${dimension}`}
    />
  );
}
