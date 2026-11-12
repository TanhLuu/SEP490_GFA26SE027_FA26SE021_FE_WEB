import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon } from '@/shared/ui';
import type { AreaNavGroup } from './ApplicationShell';
import { ADMIN_FOCUS } from './applicationShellTheme';
import { activeSelection } from './shellNavigation';

const NAV_ITEM = `flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-[10px] border-0 bg-transparent py-2 text-left text-sm leading-5 font-medium text-white transition-colors duration-150 hover:bg-black/15 motion-reduce:transition-none ${ADMIN_FOCUS}`;
const ACTIVE_LINK =
  'aria-[current=page]:bg-black/30 aria-[current=page]:font-semibold aria-[current=page]:ring-1 aria-[current=page]:ring-white/25 aria-[current=page]:ring-inset forced-colors:aria-[current=page]:outline-2 forced-colors:aria-[current=page]:outline-[Highlight]';
const NAV_ICON = 'h-[18px] w-[18px] shrink-0 stroke-[1.7] text-(--bc-color-sidebar-foreground)';
// The trailing dot and the tree node mark the current page on the green rail.
const ACTIVE_DOT = 'size-1.5 shrink-0 rounded-full bg-green-300';

/** The navigation received from the shell is the only source of links. */
export function ApplicationTreeNavigation({
  areaLabel,
  navigation,
  compact,
  onExpand,
  onNavigate,
}: {
  areaLabel: string;
  navigation: readonly AreaNavGroup[];
  compact: boolean;
  onExpand: () => void;
  onNavigate?: () => void;
}) {
  const { pathname, search } = useLocation();
  const id = useId();
  const menuItems = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState<{ path: string; groups: Record<string, boolean> }>({
    path: pathname,
    groups: {},
  });
  const openGroups = expanded.path === pathname ? expanded.groups : {};
  // The shell's exact/prefix/alias/query matching; the longest match wins.
  const activeTo = activeSelection(navigation, pathname, search)?.item.to;

  useEffect(() => {
    const selected = menuItems.current?.querySelector<HTMLElement>('a[aria-current="page"]');
    const target = selected?.getClientRects().length
      ? selected
      : menuItems.current?.querySelector<HTMLElement>('[data-active="true"]');
    target?.scrollIntoView({ block: 'nearest' });
  }, [pathname, search, compact]);
  const navigate = () => onNavigate?.();

  return (
    <nav
      aria-label={`Điều hướng ${areaLabel}`}
      className={`flex min-h-0 flex-1 flex-col overflow-hidden [scrollbar-gutter:auto] ${compact ? 'px-2' : 'px-3'} pt-3 pb-4`}
    >
      <div
        ref={menuItems}
        className="min-h-0 flex-1 overscroll-contain overflow-y-auto px-1 pt-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {navigation.map((group, index) => {
          const first = group.items[0];
          if (!first) return null;
          const active = group.items.some((item) => item.to === activeTo);
          const isOpen = !compact && (openGroups[group.label] ?? active);
          const childrenId = `${id}-group-${index}`;
          const section = group.section && group.section !== navigation[index - 1]?.section;
          return (
            <div className="mb-2" key={group.label}>
              {section ? (
                <p
                  className={`${compact ? 'hidden' : ''} m-0 px-3 pt-4 pb-2 text-[0.6875rem] leading-4 font-semibold tracking-[0.08em] text-(--bc-color-sidebar-foreground) uppercase`}
                >
                  {group.section}
                </p>
              ) : null}
              {group.items.length === 1 ? (
                <Link
                  to={first.to}
                  className={`${NAV_ITEM} ${ACTIVE_LINK} ${compact ? 'justify-center px-2' : 'px-3'}`}
                  aria-current={active ? 'page' : undefined}
                  title={compact ? group.label : undefined}
                  onClick={navigate}
                >
                  <Icon name={group.icon ?? 'layout'} className={NAV_ICON} />
                  <span className={compact ? 'sr-only' : 'min-w-0 flex-1'}>{group.label}</span>
                  {active && !compact ? <span aria-hidden="true" className={ACTIVE_DOT} /> : null}
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    className={`${NAV_ITEM} ${compact ? 'justify-center px-2 data-[active=true]:bg-black/30 data-[active=true]:ring-1 data-[active=true]:ring-white/25 data-[active=true]:ring-inset' : 'px-3 data-[active=true]:font-semibold'}`}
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
                    <Icon name={group.icon ?? 'layout'} className={NAV_ICON} />
                    <span className={compact ? 'sr-only' : 'min-w-0 flex-1'}>{group.label}</span>
                    <Icon
                      name="chevron"
                      className={`${compact ? 'hidden' : ''} ml-auto h-4 w-4 shrink-0 stroke-2 text-(--bc-color-sidebar-foreground) transition-transform duration-150 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  <ul
                    id={childrenId}
                    className="mt-0.5 mr-0 mb-1.5 ml-[21px] border-l border-white/25 py-0.5 pr-0 pl-[18px]"
                    hidden={!isOpen}
                  >
                    {group.items.map((item) => (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          aria-current={item.to === activeTo ? 'page' : undefined}
                          className={`relative my-px flex min-h-[34px] items-center rounded-lg bg-transparent px-2.5 py-1.5 text-[13.5px] leading-5 text-white/85 transition-colors duration-150 hover:bg-black/15 hover:text-white motion-reduce:transition-none aria-[current=page]:font-semibold aria-[current=page]:text-white forced-colors:aria-[current=page]:outline-2 forced-colors:aria-[current=page]:outline-[Highlight] ${ADMIN_FOCUS}`}
                          onClick={navigate}
                        >
                          {item.to === activeTo ? (
                            <span
                              aria-hidden="true"
                              className="absolute top-1/2 -left-[23px] size-2 -translate-y-1/2 rounded-full bg-green-300 ring-3 ring-(--bc-color-sidebar-brand)"
                            />
                          ) : null}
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
