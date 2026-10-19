import { Link, useLocation } from 'react-router';
import { networkingPaths } from '../networkingPaths';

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
          [networkingPaths.needs, 'Bài đăng'],
          [networkingPaths.myNeeds, 'Bài của tôi'],
          [networkingPaths.forYou, 'Dành cho bạn'],
          [networkingPaths.saved, 'Đã lưu'],
        ] as const
      ).map(([to, label]) => (
        <Link
          key={to}
          to={to}
          aria-current={current === to ? 'page' : undefined}
          className={`rounded-md border px-4 py-2 text-body ${current === to ? 'border-primary bg-primary-subtle text-primary' : 'border-border text-fg-secondary hover:bg-page'}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
