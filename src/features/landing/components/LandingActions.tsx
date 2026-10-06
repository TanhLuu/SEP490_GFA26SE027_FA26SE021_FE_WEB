import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { buttonClassName, type ButtonVariant } from '@/shared/ui';

// Labels never wrap inside a button; the action group wraps instead.
const ctaClass = (variant: ButtonVariant) => `${buttonClassName(variant)} whitespace-nowrap`;

export interface LandingActionsProps {
  /** Label of the primary call to action for signed-out visitors. */
  startLabel?: string;
  /** Compact header variant (shorter labels, no wrapping). */
  compact?: boolean;
}

/**
 * Calls to action that adapt to the session. A signed-in visitor gets a single "Vào ứng dụng" link to
 * the existing app entry, which resolves their area from the IAM access context — the landing page
 * never decides a role itself.
 */
export function LandingActions({
  startLabel = 'Bắt đầu với BizConnect',
  compact = false,
}: LandingActionsProps) {
  const { status } = useAuth();
  const layout = compact ? 'flex items-center gap-2' : 'flex flex-col gap-3 sm:flex-row';

  if (status === 'authenticated') {
    return (
      <div className={layout}>
        <Link to={APP_ENTRY_PATH} className={ctaClass('primary')}>
          Vào ứng dụng
        </Link>
      </div>
    );
  }

  const start = (
    <Link to={authPaths.register} className={ctaClass('primary')}>
      {startLabel}
    </Link>
  );
  const login = (
    <Link to={authPaths.login} className={ctaClass(compact ? 'ghost' : 'outline')}>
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
