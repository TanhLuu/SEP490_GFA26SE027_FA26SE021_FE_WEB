import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { Button } from '@/components/ui/button';

export interface LandingActionsProps {
  /** Label of the primary call to action for signed-out visitors. */
  startLabel?: string;
  /** Compact header variant (shorter labels, no wrapping). */
  compact?: boolean;
  /** Surface tone for contrast. */
  tone?: 'light' | 'dark' | 'luxury' | 'executive' | 'bni' | 'futuristic';
  /** Additional custom classNames */
  className?: string;
}

/**
 * Calls to action that adapt to the session.
 * Standardized using @/components/ui/button with sharp corners and uppercase tracking.
 */
export function LandingActions({
  startLabel = 'Bắt đầu với BizConnect',
  compact = false,
  className = '',
}: LandingActionsProps) {
  const { status } = useAuth();
  const layout = compact
    ? 'flex items-center gap-2.5 whitespace-nowrap flex-nowrap'
    : 'flex flex-col sm:flex-row items-center gap-3.5 whitespace-nowrap flex-nowrap';

  if (status === 'authenticated') {
    return (
      <div className={`${layout} ${className}`.trim()}>
        <Button asChild variant="primary" size={compact ? 'sm' : 'lg'}>
          <Link to={APP_ENTRY_PATH}>
            <span className="flex items-center gap-2">
              Vào ứng dụng
              <svg
                className="h-4 w-4 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </span>
          </Link>
        </Button>
      </div>
    );
  }

  const start = (
    <Button asChild variant="primary" size={compact ? 'sm' : 'lg'}>
      <Link to={authPaths.register}>
        <span className="flex items-center gap-2">
          {startLabel}
          {!compact && (
            <svg
              className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M13 7l5 5m0 0l-5 5m5-5H6"
              />
            </svg>
          )}
        </span>
      </Link>
    </Button>
  );

  const login = (
    <Button asChild variant="outline" size={compact ? 'sm' : 'lg'}>
      <Link to={authPaths.login}>
        <span>Đăng nhập</span>
      </Link>
    </Button>
  );

  return (
    <div className={`${layout} ${className}`.trim()}>
      {compact ? login : start}
      {compact ? start : login}
    </div>
  );
}
