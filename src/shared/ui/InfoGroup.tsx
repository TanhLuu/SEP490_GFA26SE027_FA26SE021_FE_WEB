import type { ReactNode } from 'react';

export type InfoItem = readonly [label: string, value: ReactNode, wide?: boolean];

/** A titled group of short facts laid out in columns; empty values show a dash. */
export function InfoGroup({ title, items }: { title: string; items: readonly InfoItem[] }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <h3 className="text-[12.5px] font-semibold! text-fg-secondary">{title}</h3>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
        {items.map(([label, value, wide]) => (
          <div key={label} className={`min-w-0 border-0! py-0! ${wide ? 'sm:col-span-2' : ''}`}>
            <dt className="mb-0.5! text-[12.5px] text-fg-muted">{label}</dt>
            <dd
              className={`text-sm font-medium text-fg ${wide ? 'break-words' : 'truncate'}`}
              title={typeof value === 'string' ? value : undefined}
            >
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
