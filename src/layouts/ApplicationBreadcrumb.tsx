import { Fragment } from 'react';
import { Link } from 'react-router';
import { Icon } from '@/shared/ui';
import type { AreaNavGroup, AreaNavItem } from './ApplicationShell';

/**
 * Where the open page sits in the menu: area, section, page. On a record page the last step links
 * back to its list, so the bar always tells the list apart from one of its records.
 */
export function ApplicationBreadcrumb({
  areaLabel,
  active,
  fallback,
  pathname,
  brand,
}: {
  areaLabel: string;
  active: { group: AreaNavGroup; item: AreaNavItem } | null;
  /** Name of a page outside the menu (account settings). */
  fallback: string | null;
  pathname: string;
  brand: boolean;
}) {
  // A section named like the area (association "Hiệp hội"), or like its only page, is not repeated.
  const steps = active
    ? [active.group.label, active.item.label]
        .slice(active.group.items.length > 1 ? 0 : 1)
        .filter((label, index, all) => label !== areaLabel && all.indexOf(label) === index)
    : fallback
      ? [fallback]
      : [];
  const listPath = active && active.item.to.split('?')[0] !== pathname ? active.item.to : null;
  return (
    <div className="flex min-w-0 items-center gap-2 text-body">
      <span className={brand ? 'text-fg-secondary' : 'font-semibold text-fg'}>{areaLabel}</span>
      {steps.map((label, index) => {
        const last = index === steps.length - 1;
        return (
          <Fragment key={label}>
            <Icon name="chevron" className="h-3.5 w-3.5 -rotate-90 text-fg-muted" />
            {last && listPath ? (
              <Link to={listPath} className="rounded-sm font-semibold hover:underline">
                {label}
              </Link>
            ) : (
              <span
                className={
                  last ? `font-semibold ${brand ? 'text-fg' : 'text-primary'}` : 'text-fg-secondary'
                }
              >
                {label}
              </span>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
