import { NavLink } from 'react-router';
import { networkingPaths } from '../networkingPaths';

export function PostNavigation() {
  return (
    <nav aria-label="Bài đăng B2B" className="flex flex-wrap gap-2">
      {(
        [
          [networkingPaths.needs, 'Khám phá'],
          [networkingPaths.myNeeds, 'Bài của tôi'],
          [networkingPaths.saved, 'Đã lưu'],
        ] as const
      ).map(([to, label]) => (
        <NavLink
          key={to}
          to={to}
          end
          className={({ isActive }) =>
            `rounded-md border px-4 py-2 text-body ${isActive ? 'border-primary bg-primary-subtle text-primary' : 'border-border text-fg-secondary'}`
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
