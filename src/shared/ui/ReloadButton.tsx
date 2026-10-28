import { useInRouterContext, useLocation } from 'react-router';
import { Button, type ButtonProps } from './Button';
import { Icon } from './Icon';

interface ReloadButtonProps extends ButtonProps {
  /** Presentation only: use the caller's existing fetch state. */
  refreshing?: boolean;
}

/** Compact reload control in SA; other workspaces retain their existing button content. */
export function ReloadButton(props: ReloadButtonProps) {
  const routed = useInRouterContext();
  return routed ? <RoutedReloadButton {...props} /> : <ReloadControl {...props} />;
}

function RoutedReloadButton(props: ReloadButtonProps) {
  const { pathname } = useLocation();
  return (
    <ReloadControl {...props} compact={pathname === '/admin' || pathname.startsWith('/admin/')} />
  );
}

function ReloadControl({
  compact = false,
  refreshing = false,
  children,
  className = '',
  ...props
}: ReloadButtonProps & { compact?: boolean }) {
  if (!compact)
    return (
      <Button {...props} className={className}>
        {children}
      </Button>
    );

  const label = props['aria-label'] ?? (typeof children === 'string' ? children.trim() : 'Tải lại');
  return (
    <Button
      {...props}
      className={`sa-reload-button ${className}`}
      aria-label={label}
      title={props.title ?? label}
      aria-busy={props['aria-busy'] ?? (refreshing || props.loading || undefined)}
    >
      {props.loading ? null : (
        <Icon
          name="refresh"
          className={`h-4 w-4 shrink-0${refreshing ? ' animate-spin motion-reduce:animate-none' : ''}`}
        />
      )}
    </Button>
  );
}
