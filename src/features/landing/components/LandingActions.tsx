import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { buttonClassName } from '@/shared/ui';

// Labels never wrap inside a button; the action group wraps instead.
const NO_WRAP = 'whitespace-nowrap';

/** Secondary action on dark (inverse) surfaces, where the standard outline lacks contrast. */
const INVERSE_SECONDARY =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border-inverse px-4 text-button text-fg-inverse transition-colors hover:bg-inverse-raised';

export interface LandingActionsProps {
  /** Label of the primary call to action for signed-out visitors. */
  startLabel?: string;
  /** Compact header variant (shorter labels, no wrapping). */
  compact?: boolean;
  /** `dark` when placed on an inverse (slate-900) surface. */
  tone?: 'light' | 'dark';
}

/**
 * Calls to action that adapt to the session. A signed-in visitor gets a single "Vào ứng dụng" link to
 * the existing app entry, which resolves their area from the IAM access context — the landing page
 * never decides a role itself.
 */
export function LandingActions({
  startLabel = 'Bắt đầu với BizConnect',
  compact = false,
  tone = 'light',
}: LandingActionsProps) {
  const { status } = useAuth();
  const layout = compact ? 'flex items-center gap-2' : 'flex flex-col gap-3 sm:flex-row';
  const primary = `${buttonClassName('primary')} ${NO_WRAP}`;
  const secondary =
    tone === 'dark'
      ? `${INVERSE_SECONDARY} ${NO_WRAP}`
      : `${buttonClassName(compact ? 'ghost' : 'outline')} ${NO_WRAP}`;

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
  // Header convention: sign-in first, primary action last; page sections lead with the primary.
  return (
    <div className={layout}>
      {compact ? login : start}
      {compact ? start : login}
    </div>
  );
}
