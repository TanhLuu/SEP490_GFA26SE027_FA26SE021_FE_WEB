import { useInRouterContext, useLocation } from 'react-router';
import { Button, type ButtonProps } from './Button';

interface ReloadButtonProps extends ButtonProps {
  /** Presentation only: use the caller's existing fetch state. */
  refreshing?: boolean;
}

/** SA has no manual reload controls; other workspaces retain their existing buttons. */
export function ReloadButton(props: ReloadButtonProps) {
  const routed = useInRouterContext();
  return routed ? <RoutedReloadButton {...props} /> : <ReloadControl {...props} />;
}

function RoutedReloadButton(props: ReloadButtonProps) {
  const { pathname } = useLocation();
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return null;
  return <ReloadControl {...props} />;
}

function ReloadControl({ refreshing, ...buttonProps }: ReloadButtonProps) {
  // This wrapper-only hint must not be forwarded to the native button.
  void refreshing;
  return <Button {...buttonProps} />;
}
