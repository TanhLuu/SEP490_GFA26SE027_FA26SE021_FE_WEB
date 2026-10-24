import { Link, useLocation } from 'react-router';
import { networkingPaths } from '../networkingPaths';
import { Icon } from '@/shared/ui';

export function PostNavigation({ ownPost = false }: { ownPost?: boolean }) {
  const { pathname } = useLocation();
  const current =
    ownPost || pathname.startsWith(networkingPaths.myNeeds)
      ? networkingPaths.myNeeds
      : pathname.startsWith(networkingPaths.forYou)
        ? networkingPaths.forYou
        : pathname.startsWith(networkingPaths.saved)
          ? networkingPaths.saved
          : networkingPaths.needs;
  return (
    <nav aria-label="Bài đăng B2B" className="flex flex-wrap gap-2">
      {(
        [
          [networkingPaths.needs, 'Bài đăng', 'network'],
          [networkingPaths.myNeeds, 'Bài của tôi', 'document'],
          [networkingPaths.forYou, 'Dành cho bạn', 'sparkles'],
          [networkingPaths.saved, 'Đã lưu', 'compass'],
        ] as const
      ).map(([to, label, icon]) => (
        <Link
          key={to}
          to={to}
          aria-current={current === to ? 'page' : undefined}
          className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-body ${current === to ? 'border-primary bg-primary-subtle text-primary' : 'border-border text-fg-secondary hover:bg-page'}`}
        >
          <Icon name={icon} className="biz-post-nav-icon h-4 w-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
