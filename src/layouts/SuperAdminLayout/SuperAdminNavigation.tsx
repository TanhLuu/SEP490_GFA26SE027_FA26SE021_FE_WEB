import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon } from '@/shared/ui';
import type { AreaNavGroup } from '../ApplicationShell';

/** The navigation received from the shell is the only source of links. */
export function SuperAdminNavigation({
  navigation,
  compact,
  onExpand,
  onNavigate,
}: {
  navigation: readonly AreaNavGroup[];
  compact: boolean;
  onExpand: () => void;
  onNavigate?: () => void;
}) {
  const { pathname } = useLocation();
  const id = useId();
  const menuItems = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState<{ path: string; groups: Record<string, boolean> }>({
    path: pathname,
    groups: {},
  });
  const openGroups = expanded.path === pathname ? expanded.groups : {};
  // Keep the shell's exact/prefix/alias matching and choose the longest match.
  let activeTo: string | undefined;
  let longest = -1;
  for (const group of navigation) {
    for (const item of group.items) {
      for (const path of [item.to, ...(item.activePaths ?? [])]) {
        if (
          (pathname === path || (!item.end && pathname.startsWith(`${path}/`))) &&
          path.length > longest
        ) {
          activeTo = item.to;
          longest = path.length;
        }
      }
    }
  }

  useEffect(() => {
    const selected = menuItems.current?.querySelector<HTMLElement>('a[aria-current="page"]');
    const target = selected?.getClientRects().length
      ? selected
      : menuItems.current?.querySelector<HTMLElement>('[data-active="true"]');
    target?.scrollIntoView({ block: 'nearest' });
  }, [pathname, compact]);
  const navigate = () => onNavigate?.();

  return (
    <nav
      aria-label="Điều hướng Quản trị nền tảng"
      className="application-navigation sa-sidebar-navigation"
    >
      <div ref={menuItems} className="sa-nav-items">
        {navigation.map((group, index) => {
          const first = group.items[0];
          if (!first) return null;
          const active = group.items.some((item) => item.to === activeTo);
          const isOpen = !compact && (openGroups[group.label] ?? active);
          const childrenId = `${id}-group-${index}`;
          const section = group.section && group.section !== navigation[index - 1]?.section;
          return (
            <div className="sa-nav-group" key={group.label}>
              {section ? <p className="application-navigation-section">{group.section}</p> : null}
              {group.items.length === 1 ? (
                <Link
                  to={first.to}
                  className="sa-nav-link"
                  aria-current={active ? 'page' : undefined}
                  title={compact ? group.label : undefined}
                  onClick={navigate}
                >
                  <Icon name={group.icon ?? 'layout'} className="h-4 w-4 shrink-0" />
                  <span className="sa-nav-text">{group.label}</span>
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    className="sa-nav-group-toggle"
                    data-active={active || undefined}
                    aria-label={compact ? `Mở nhóm ${group.label}` : undefined}
                    aria-expanded={isOpen}
                    aria-controls={childrenId}
                    title={compact ? group.label : undefined}
                    onClick={() => {
                      if (compact) onExpand();
                      setExpanded({
                        path: pathname,
                        groups: { ...openGroups, [group.label]: compact || !isOpen },
                      });
                    }}
                  >
                    <Icon name={group.icon ?? 'layout'} className="h-4 w-4 shrink-0" />
                    <span className="sa-nav-text">{group.label}</span>
                    <Icon
                      name="chevron"
                      className={`sa-nav-chevron h-3.5 w-3.5${isOpen ? ' rotate-180' : ''}`}
                    />
                  </button>
                  <ul id={childrenId} className="sa-nav-subitems" hidden={!isOpen}>
                    {group.items.map((item) => (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          aria-current={item.to === activeTo ? 'page' : undefined}
                          onClick={navigate}
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
