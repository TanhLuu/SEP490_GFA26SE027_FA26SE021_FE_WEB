import { Link } from 'react-router';
import { Icon } from './Icon';

/** The framed arrow before the title of a record or form page; `label` says where it goes. */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      aria-label={label}
      title={label}
      className="inline-grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
    >
      <Icon name="arrowLeft" className="h-[18px] w-[18px]" />
    </Link>
  );
}
