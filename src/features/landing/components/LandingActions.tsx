import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';

const NO_WRAP = 'whitespace-nowrap';

const SHARP_PRIMARY =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-none bg-slate-950 px-6 py-2.5 text-sm font-semibold text-white tracking-wide transition-all duration-200 hover:bg-slate-800 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950';

const SHARP_SECONDARY =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 tracking-wide transition-all duration-200 hover:border-slate-950 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950';

const SHARP_DARK_PRIMARY =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-none bg-white px-6 py-2.5 text-sm font-semibold text-slate-950 tracking-wide transition-all duration-200 hover:bg-slate-100 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

const SHARP_DARK_SECONDARY =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-slate-700 bg-slate-900/70 px-5 py-2.5 text-sm font-semibold text-slate-200 tracking-wide transition-all duration-200 hover:border-slate-400 hover:text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

const SHARP_COMPACT_PRIMARY =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-none bg-slate-950 px-4 py-1.5 text-xs font-semibold text-white tracking-wide transition-all duration-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950';

const SHARP_COMPACT_SECONDARY =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-none border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-200 hover:border-slate-950 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950';

const SHARP_COMPACT_DARK_PRIMARY =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-none bg-white px-4 py-1.5 text-xs font-semibold text-slate-950 tracking-wide transition-all duration-200 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

const SHARP_COMPACT_DARK_SECONDARY =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-none border border-slate-700 bg-slate-900/70 px-3.5 py-1.5 text-xs font-medium text-slate-300 transition-colors duration-200 hover:border-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

const SHARP_BNI_PRIMARY =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-none bg-[#C8102E] px-6 py-2.5 text-sm font-bold text-white tracking-wide transition-all duration-200 hover:bg-[#A60D25] hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E]';

const SHARP_BNI_SECONDARY =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-900 tracking-wide transition-all duration-200 hover:border-[#C8102E] hover:text-[#C8102E] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950';

const SHARP_COMPACT_BNI_PRIMARY =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-none bg-[#C8102E] px-4 py-1.5 text-xs font-bold text-white tracking-wide transition-all duration-200 hover:bg-[#A60D25] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E]';

const SHARP_COMPACT_BNI_SECONDARY =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-none border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors duration-200 hover:border-[#C8102E] hover:text-[#C8102E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950';

const QUIET_LUXURY_PRIMARY =
  'inline-flex min-h-12 items-center justify-center gap-3 rounded-none bg-[#1A56DB] px-8 py-3.5 text-xs font-sans font-medium uppercase tracking-[0.2em] text-[#FFFFFF] transition-all duration-300 hover:bg-[#1E40AF] border border-[#1A56DB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A56DB] shadow-sm';

const QUIET_LUXURY_SECONDARY =
  'inline-flex min-h-12 items-center justify-center gap-3 rounded-none border border-[#D1D9E2] bg-white px-7 py-3.5 text-xs font-sans font-medium uppercase tracking-[0.2em] text-[#0F1D30] transition-all duration-300 hover:border-[#1A56DB] hover:text-[#1A56DB] hover:bg-[#F8F9FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A56DB]';

const QUIET_LUXURY_COMPACT_PRIMARY =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-none bg-[#1A56DB] px-5 py-2 text-[11px] font-sans font-medium uppercase tracking-[0.18em] text-[#FFFFFF] transition-all duration-300 hover:bg-[#1E40AF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A56DB] shadow-xs';

const QUIET_LUXURY_COMPACT_SECONDARY =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-none border border-[#D1D9E2] bg-white px-4 py-2 text-[11px] font-sans font-medium uppercase tracking-[0.18em] text-[#0F1D30] transition-colors duration-200 hover:border-[#1A56DB] hover:text-[#1A56DB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A56DB]';

export interface LandingActionsProps {
  /** Label of the primary call to action for signed-out visitors. */
  startLabel?: string;
  /** Compact header variant (shorter labels, no wrapping). */
  compact?: boolean;
  /** Surface tone for contrast. */
  tone?: 'light' | 'dark' | 'luxury' | 'executive' | 'bni';
}

/**
 * Calls to action that adapt to the session.
 * Phong cách Quiet Luxury: Tối giản, thanh nhã, khoảng đệm thoáng đạt.
 */
export function LandingActions({
  startLabel = 'Bắt đầu với BizConnect',
  compact = false,
  tone = 'luxury',
}: LandingActionsProps) {
  const { status } = useAuth();
  const layout = compact ? 'flex items-center gap-2.5' : 'flex flex-col gap-4 sm:flex-row';

  let primaryStyle = QUIET_LUXURY_PRIMARY;
  let secondaryStyle = QUIET_LUXURY_SECONDARY;
  let compactPrimaryStyle = QUIET_LUXURY_COMPACT_PRIMARY;
  let compactSecondaryStyle = QUIET_LUXURY_COMPACT_SECONDARY;

  if (tone === 'bni') {
    primaryStyle = SHARP_BNI_PRIMARY;
    secondaryStyle = SHARP_BNI_SECONDARY;
    compactPrimaryStyle = SHARP_COMPACT_BNI_PRIMARY;
    compactSecondaryStyle = SHARP_COMPACT_BNI_SECONDARY;
  } else if (tone === 'light') {
    primaryStyle = SHARP_PRIMARY;
    secondaryStyle = SHARP_SECONDARY;
    compactPrimaryStyle = SHARP_COMPACT_PRIMARY;
    compactSecondaryStyle = SHARP_COMPACT_SECONDARY;
  } else if (tone === 'dark') {
    primaryStyle = SHARP_DARK_PRIMARY;
    secondaryStyle = SHARP_DARK_SECONDARY;
    compactPrimaryStyle = SHARP_COMPACT_DARK_PRIMARY;
    compactSecondaryStyle = SHARP_COMPACT_DARK_SECONDARY;
  }

  const primary = compact ? `${compactPrimaryStyle} ${NO_WRAP}` : `${primaryStyle} ${NO_WRAP}`;

  const secondary = compact
    ? `${compactSecondaryStyle} ${NO_WRAP}`
    : `${secondaryStyle} ${NO_WRAP}`;

  if (status === 'authenticated') {
    return (
      <div className={layout}>
        <Link to={APP_ENTRY_PATH} className={primary}>
          Vào ứng dụng
        </Link>
      </div>
    );
  }

  const start = (
    <Link to={authPaths.register} className={primary}>
      {startLabel}
    </Link>
  );

  const login = (
    <Link to={authPaths.login} className={secondary}>
      Đăng nhập
    </Link>
  );

  return (
    <div className={layout}>
      {compact ? login : start}
      {compact ? start : login}
    </div>
  );
}
