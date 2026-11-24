import { isBusinessAccess, useAuth } from '@/core/auth';
import { AccountAreaLayout } from '@/layouts/AccountAreaLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { PageLoader } from '@/shared/ui';

/**
 * Shell of the PayOS return pages. Association payers come back signed in and keep their workspace
 * shell. Businesses pay in the mobile app, so PayOS returns them to this browser without a Web
 * session: they get the public shell and the page tells them to go back to the app.
 */
export function PaymentReturnLayout() {
  const auth = useAuth();
  if (auth.status === 'loading') return <PageLoader label="Đang khôi phục phiên đăng nhập…" />;
  if (auth.status === 'authenticated' && !isBusinessAccess(auth.accessContext))
    return <AccountAreaLayout />;
  return <PublicLayout />;
}
