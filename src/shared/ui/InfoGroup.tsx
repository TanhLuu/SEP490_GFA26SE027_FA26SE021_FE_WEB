import type { ReactNode } from 'react';

export type InfoItem = readonly [label: string, value: ReactNode, wide?: boolean];

/** A titled group of short facts laid out in columns; empty values show a dash. */
export function InfoGroup({ title, items }: { title: string; items: readonly InfoItem[] }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <h3 className="text-[12.5px] font-semibold! text-fg-secondary">{title}</h3>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(11rem,100%),1fr))] gap-x-6 gap-y-3">
        {items.map(([label, value, wide]) => (
          <div key={label} className={`min-w-0 border-0! py-0! ${wide ? 'sm:col-span-2' : ''}`}>
            <dt className="mb-0.5! text-[12.5px] text-fg-muted">{label}</dt>
            <dd className="text-sm font-medium break-words text-fg">
              {value === null || value === undefined || value === '' ? (
                <span className="font-normal text-fg-muted">—</span>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
