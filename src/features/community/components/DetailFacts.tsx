import type { ReactNode } from 'react';

export interface Fact {
  label: string;
  value: ReactNode;
}

/**
 * Record facts as compact label/value rows (tighter than the admin theme's default `dl` rows) for the side column of a detail page, so a whole
 * record reads at a glance without the page growing taller than the screen.
 */
export function DetailFacts({ items }: { items: readonly Fact[] }) {
  return (
    <dl className="flex min-w-0 flex-col">
      {items.map(({ label, value }) => (
        <div
          key={label}
          className="flex min-w-0 items-baseline justify-between gap-4 py-1.5! first:pt-0! last:border-b-0! last:pb-0!"
        >
          <dt className="mb-0! shrink-0 text-caption text-fg-secondary">{label}</dt>
          <dd className="min-w-0 break-words text-right text-body font-medium text-fg">
            {value === null || value === undefined || value === '' ? (
              <span className="font-normal text-fg-muted">—</span>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Tabs occupy their own row so both content columns share the same top edge. */
export function DetailColumns({
  main,
  aside,
  asideLabel,
  navigation,
}: {
  main: ReactNode;
  aside: ReactNode;
  asideLabel: string;
  navigation?: ReactNode;
}) {
  return (
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      {navigation ? <div className="min-w-0 xl:col-span-2">{navigation}</div> : null}
      <div className="flex min-w-0 flex-col gap-4">{main}</div>
      <aside aria-label={asideLabel} className="management-context flex min-w-0 flex-col gap-4">
        {aside}
      </aside>
    </div>
  );
}
