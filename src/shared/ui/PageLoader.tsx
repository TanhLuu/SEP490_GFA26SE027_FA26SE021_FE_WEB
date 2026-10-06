import { Spinner } from './Spinner';

export interface PageLoaderProps {
  label?: string;
}

/** Centered, non-blocking indicator for route-level loading (for example session restoration). */
export function PageLoader({ label = 'Đang tải…' }: PageLoaderProps) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-fg-muted">
      <span className="text-primary">
        <Spinner />
      </span>
      <p role="status" className="text-body">
        {label}
      </p>
    </div>
  );
}
