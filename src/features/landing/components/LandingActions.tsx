import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';

const NO_WRAP = 'whitespace-nowrap';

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
 * Futuristic Enterprise SaaS style with rounded-full pill buttons and strictly single-line text.
 */
export function LandingActions({
  startLabel = 'Bắt đầu với BizConnect',
  compact = false,
  className = '',
}: LandingActionsProps) {
  const { status } = useAuth();
  const layout = compact ? 'flex items-center gap-2.5 sm:gap-3 whitespace-nowrap flex-nowrap' : 'flex flex-col sm:flex-row items-center gap-3.5 sm:gap-4 whitespace-nowrap flex-nowrap';

  // Rounded-full glowing primary button
  const futuristicPrimary = compact
    ? 'inline-flex min-h-9 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#45E6FF] via-[#537CFF] to-[#9B7CFF] px-5 py-2 text-xs font-bold text-[#080B14] shadow-[0_0_20px_rgba(69,230,255,0.35)] hover:shadow-[0_0_30px_rgba(83,124,255,0.55)] hover:opacity-95 active:scale-95 transition-all duration-200 whitespace-nowrap shrink-0'
    : 'inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#45E6FF] via-[#537CFF] to-[#9B7CFF] px-8 py-3 text-sm font-bold text-[#080B14] shadow-[0_0_25px_rgba(69,230,255,0.35)] hover:shadow-[0_0_35px_rgba(83,124,255,0.55)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 whitespace-nowrap shrink-0';

  // Rounded-full glassmorphism secondary button
  const futuristicSecondary = compact
    ? 'inline-flex min-h-9 items-center justify-center gap-2 rounded-full border border-slate-700/60 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] backdrop-blur-md px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#537CFF] hover:text-[#537CFF] dark:hover:text-[#45E6FF] dark:hover:border-[#45E6FF]/50 transition-all duration-200 whitespace-nowrap shrink-0'
    : 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-slate-700/60 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] backdrop-blur-md px-7 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-[#537CFF] hover:text-[#537CFF] dark:hover:text-[#45E6FF] dark:hover:border-[#45E6FF]/50 hover:bg-white/90 dark:hover:bg-white/[0.08] transition-all duration-200 whitespace-nowrap shrink-0';

  const primary = `${futuristicPrimary} ${NO_WRAP}`;
  const secondary = `${futuristicSecondary} ${NO_WRAP}`;

  if (status === 'authenticated') {
    return (
      <div className={`${layout} ${className}`.trim()}>
        <Link to={APP_ENTRY_PATH} className={primary}>
          <span className="relative z-10 flex items-center gap-2 whitespace-nowrap">
            Vào ứng dụng
            <svg
              className="h-4 w-4 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </span>
        </Link>
      </div>
    );
  }

  const start = (
    <Link to={authPaths.register} className={primary}>
      <span className="relative z-10 flex items-center gap-2 whitespace-nowrap">
        {startLabel}
        {!compact && (
          <svg
            className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        )}
      </span>
    </Link>
  );

  const login = (
    <Link to={authPaths.login} className={secondary}>
      <span className="whitespace-nowrap">Đăng nhập</span>
    </Link>
  );

  return (
    <div className={`${layout} ${className}`.trim()}>
      {compact ? login : start}
      {compact ? start : login}
    </div>
  );
}
