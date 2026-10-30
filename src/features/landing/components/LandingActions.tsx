import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { Button } from '@/components/ui/button';
import { useLandingTheme } from '../context/ThemeContext';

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
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const { status } = useAuth();
  const layout = compact
    ? 'flex items-center gap-2.5 whitespace-nowrap'
    : 'flex flex-wrap items-center justify-center gap-3.5 whitespace-nowrap';

  if (status === 'authenticated') {
    return (
      <div className={`${layout} ${className}`.trim()}>
        <Button
          asChild
          variant="primary"
          size={compact ? 'sm' : 'default'}
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-md shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all rounded-full px-6"
        >
          <Link to={APP_ENTRY_PATH} className="flex items-center gap-2">
            <span>Vào ứng dụng</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        </Button>
      </div>
    );
  }

  if (compact) {
    return (
      <div className={`${layout} ${className}`.trim()}>
        <Link
          to={authPaths.login}
          className={`hidden px-3.5 py-1.5 text-sm font-semibold sm:inline transition-colors ${
            isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          Đăng nhập
        </Link>
        <Button
          asChild
          variant="primary"
          size="sm"
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-full px-4 py-2 shadow-sm hover:shadow-blue-500/20 hover:scale-[1.02] transition-all"
        >
          <Link to={authPaths.register}>
            <span>Bắt đầu</span>
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className={`${layout} ${className}`.trim()}>
      <Button
        asChild
        variant="primary"
        size="lg"
        className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-bold shadow-lg shadow-sky-500/25 hover:scale-[1.03] active:scale-[0.98] transition-all duration-200 rounded-full px-7 py-3.5"
      >
        <Link to={authPaths.register} className="flex items-center gap-2">
          <span>{startLabel}</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      </Button>
      <Button
        asChild
        variant="ghost"
        size="lg"
        className={`font-semibold border shadow-sm rounded-full px-7 py-3.5 transition-all duration-200 ${
          isDark
            ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
            : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200/90'
        }`}
      >
        <a href="#how">
          <span>Xem cách hoạt động</span>
        </a>
      </Button>
    </div>
  );
}
