import type { ReactNode } from 'react';
import { SmartText } from './ExpandableText';

export interface DetailItem {
  label: string;
  value: ReactNode;
  /** Spans both columns on wide screens (long text). */
  wide?: boolean;
}

/** Label/value pairs; empty values show a muted placeholder instead of a blank cell. */
export function DetailList({ items }: { items: readonly DetailItem[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className={`min-w-0 ${item.wide ? 'sm:col-span-2' : ''}`}>
          <dt className="text-caption text-fg-muted font-medium">{item.label}</dt>
          <dd className="mt-0.5 break-words text-body text-fg">
            {item.value === null || item.value === undefined || item.value === '' ? (
              <span className="text-fg-muted">—</span>
            ) : (
              <SmartText value={item.value} maxLength={130} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export interface TimelineEntry {
  id: string;
  title: ReactNode;
  meta?: ReactNode;
  description?: ReactNode;
}

/** Chronological history list (newest first is the caller's choice). */
export function Timeline({ entries, label }: { entries: readonly TimelineEntry[]; label: string }) {
  return (
    <ol aria-label={label} className="flex flex-col">
      {entries.map((entry, index) => (
        <li key={entry.id} className="relative flex gap-3 pb-5 last:pb-0">
          {index < entries.length - 1 ? (
            <span aria-hidden="true" className="absolute top-3 left-[5px] h-full w-px bg-border" />
          ) : null}
          <span
            aria-hidden="true"
            className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-pill border-2 border-primary bg-surface"
          />
          <div className="min-w-0 flex-1">
            <div className="text-body font-medium text-fg">{entry.title}</div>
            {entry.meta ? <div className="text-caption text-fg-muted">{entry.meta}</div> : null}
            {entry.description ? (
              <div className="mt-1 whitespace-pre-line break-words text-body text-fg-secondary">
                <SmartText value={entry.description} maxLength={90} />
              </div>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

