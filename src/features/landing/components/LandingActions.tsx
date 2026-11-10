import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { LandingButton } from './LandingButton';

export interface LandingActionsProps {
  startLabel?: string;
  compact?: boolean;
  tone?: 'light' | 'dark' | 'luxury' | 'executive' | 'bni' | 'futuristic';
  className?: string;
}

export function LandingActions({
  startLabel = 'Bắt đầu với BizConnect',
  compact = false,
  className = '',
}: LandingActionsProps) {
  const theme: string = 'light';
  const isDark = theme === 'dark';
  const { status } = useAuth();
  const layout = compact
    ? 'flex items-center gap-2.5 whitespace-nowrap'
    : 'flex flex-wrap items-center justify-center gap-3.5 whitespace-nowrap';

  if (status === 'authenticated') {
    return (
      <div className={`${layout} ${className}`.trim()}>
        <LandingButton
          asChild
          variant="primary"
          size={compact ? 'sm' : 'default'}
          className="landing-green-gradient bg-green-600 hover:bg-green-700 text-white font-semibold shadow-md shadow-green-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all rounded-full px-6"
        >
          <Link to={APP_ENTRY_PATH} className="flex items-center gap-2">
            <span>Vào ứng dụng</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        </LandingButton>
      </div>
    );
  }

  if (compact) {
    return (
      <div className={`${layout} ${className}`.trim()}>
        <Link
          to={authPaths.login}
          className="hidden rounded-full border border-slate-200/90 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 hover:border-green-200 hover:bg-green-50 hover:text-green-900 hover:shadow-green-900/10 sm:inline"
        >
          Đăng nhập
        </Link>
        <LandingButton
          asChild
          variant="primary"
          size="sm"
          className="landing-green-gradient bg-green-600 hover:bg-green-700 text-white font-semibold rounded-full px-4 py-2 shadow-sm hover:shadow-green-500/20 hover:scale-[1.02] transition-all"
        >
          <Link to={authPaths.register}>
            <span>Bắt đầu</span>
          </Link>
        </LandingButton>
      </div>
    );
  }

  return (
    <div className={`${layout} ${className}`.trim()}>
      <LandingButton
        asChild
        variant="primary"
        size="lg"
        className="landing-green-gradient bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-bold shadow-lg shadow-green-500/25 hover:scale-[1.03] active:scale-[0.98] transition-all duration-200 rounded-full px-7 py-3.5"
      >
        <Link to={authPaths.register} className="flex items-center gap-2">
          <span>{startLabel}</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      </LandingButton>
      <LandingButton
        asChild
        variant="ghost"
        size="lg"
        className={`font-semibold border shadow-sm rounded-full px-7 py-3.5 transition-all duration-200 ${
          isDark
            ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
            : 'bg-white text-slate-700 border-slate-200/90 hover:!bg-green-50 hover:!text-green-900 hover:!border-green-200 hover:shadow-green-900/10'
        }`}
      >
        <a href="#how">
          <span>Xem cách hoạt động</span>
        </a>
      </LandingButton>
    </div>
  );
}
