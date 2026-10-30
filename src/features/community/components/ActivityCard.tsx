import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonClassName, StatusBadge, type StatusTone } from '@/shared/ui';

export function ActivityCard({
  title,
  to,
  status,
  eyebrow,
  children,
}: {
  title: string;
  to: string;
  status: { label: string; tone: StatusTone };
  eyebrow?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-xl border border-border bg-surface p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-fg-muted">
        {eyebrow}
        <StatusBadge {...status} />
      </div>
      <h2 className="text-body font-semibold leading-snug text-fg">
        <Link to={to} className="hover:text-primary hover:underline">
          {title}
        </Link>
      </h2>
      <div className="flex-1 space-y-2 text-caption text-fg-secondary">{children}</div>
      <Link to={to} className={`${buttonClassName('outline')} mt-2 w-full`}>
        Xem chi tiết
      </Link>
    </article>
  );
}
