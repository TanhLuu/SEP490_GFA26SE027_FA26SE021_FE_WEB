import { Link } from 'react-router';
import { Icon } from '@/shared/ui';

export function NotificationBell({ to, count }: { to: string; count: number | null }) {
  const unread = count ?? 0;
  const label = unread > 0 ? `Thông báo, ${unread} chưa đọc` : 'Thông báo';
  return (
    <Link
      to={to}
      aria-label={label}
      title={label}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-md text-fg-secondary hover:bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <Icon name="bell" className="h-5 w-5" />
      {unread > 0 ? (
        <span
          aria-hidden="true"
          className="absolute right-1 top-1 inline-flex min-w-[1.125rem] items-center justify-center rounded-pill bg-danger px-1 text-caption font-semibold leading-[1.125rem] text-fg-on-action"
        >
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </Link>
  );
}
