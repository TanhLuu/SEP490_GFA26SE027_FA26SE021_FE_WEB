import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { createPortal } from 'react-dom';
import { Icon } from '@/shared/ui';
import type { AreaNavGroup } from '../ApplicationShell';

function searchable(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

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
  const searchInput = useRef<HTMLInputElement>(null);
  const menuItems = useRef<HTMLDivElement>(null);
  const focusSearch = useRef(false);
  // Move the same search control into the desktop topbar; mobile retains it in the drawer.
  const [searchPortal] = useState(() => document.createElement('div'));
  useEffect(() => {
    if (onNavigate) return;
    const host = document.getElementById('sa-topbar-search');
    host?.appendChild(searchPortal);
    return () => searchPortal.remove();
  }, [onNavigate, searchPortal]);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<{ path: string; groups: Record<string, boolean> }>({
    path: pathname,
    groups: {},
  });
  const openGroups = expanded.path === pathname ? expanded.groups : {};
  const query = compact ? '' : searchable(search.trim());

  useEffect(() => {
    if (!compact && focusSearch.current) {
      focusSearch.current = false;
      searchInput.current?.focus();
    }
  }, [compact]);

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

  const results = navigation.flatMap((group, index) => {
    const groupMatches = searchable(`${group.label} ${group.section ?? ''}`).includes(query);
    const items = group.items.filter(
      (item) => groupMatches || searchable(item.label).includes(query),
    );
    return items.length ? [{ group, items, index }] : [];
  });
  useEffect(() => {
    if (query) return;
    const selected = menuItems.current?.querySelector<HTMLElement>('a[aria-current="page"]');
    const target = selected?.getClientRects().length
      ? selected
      : menuItems.current?.querySelector<HTMLElement>('[data-active="true"]');
    target?.scrollIntoView({ block: 'nearest' });
  }, [pathname, query, compact]);
  const navigate = () => {
    setSearch('');
    onNavigate?.();
  };
  const clearSearch = () => {
    setSearch('');
    setExpanded({ path: pathname, groups: {} });
    searchInput.current?.focus();
  };

  const searchControl = (
    <div className="sa-nav-search">
      {compact && onNavigate ? (
        <button
          type="button"
          className="sa-nav-search-open"
          aria-label="Tìm chức năng"
          title="Tìm chức năng"
          onClick={() => {
            focusSearch.current = true;
            onExpand();
          }}
        >
          <Icon name="search" className="h-4 w-4" />
        </button>
      ) : (
        <div className="sa-nav-search-field" role="search">
          <Icon name="search" className="h-4 w-4 shrink-0" />
          <input
            ref={searchInput}
            type="search"
            aria-label="Tìm chức năng trong menu"
            placeholder="Tìm chức năng…"
            title="Tìm chức năng (Ctrl/⌘ + K)"
            value={search}
            onFocus={() => {
              if (compact) onExpand();
            }}
            onChange={(event) => {
              setSearch(event.target.value);
              setExpanded({ path: pathname, groups: {} });
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && search) {
                event.preventDefault();
                event.stopPropagation();
                clearSearch();
              }
            }}
            autoComplete="off"
          />
          <kbd className="sa-search-shortcut" aria-hidden="true">
            Ctrl K
          </kbd>
          {search ? (
            <button
              type="button"
              aria-label="Xóa từ khóa"
              title="Xóa từ khóa"
              onClick={clearSearch}
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      )}
    </div>
  );

  return (
    <nav
      aria-label="Điều hướng Quản trị nền tảng"
      className="application-navigation sa-sidebar-navigation"
    >
      {onNavigate ? searchControl : createPortal(searchControl, searchPortal)}
      {query ? (
        <p className="sa-nav-search-feedback" role="status">
          {results.length
            ? `${results.reduce((count, result) => count + result.items.length, 0)} mục phù hợp`
            : 'Không tìm thấy chức năng.'}
        </p>
      ) : null}
      <div ref={menuItems} className="sa-nav-items">
        {!results.length ? (
          <div className="sa-nav-empty">
            <p>Thử tên khác hoặc xóa từ khóa để xem toàn bộ menu.</p>
            <button type="button" onClick={clearSearch}>
              Xem toàn bộ menu
            </button>
          </div>
        ) : (
          results.map(({ group, items, index }, resultIndex) => {
            const first = items[0];
            if (!first) return null;
            const active = group.items.some((item) => item.to === activeTo);
            const isOpen = !compact && (openGroups[group.label] ?? (Boolean(query) || active));
            const childrenId = `${id}-group-${index}`;
            const section =
              !query && group.section && group.section !== results[resultIndex - 1]?.group.section;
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
                        if (compact) {
                          setSearch('');
                          onExpand();
                        }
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
                      {items.map((item) => (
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
          })
        )}
      </div>
    </nav>
  );
}
