/** A row of figures in one bordered strip, so a page reads as a few groups rather than many cards. */
export function EngagementMetricStrip({
  items,
  label,
}: {
  items: readonly { label: string; value: string; hint?: string }[];
  label?: string;
}) {
  const columns =
    { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }[items.length] ?? 'grid-cols-4';
  return (
    <dl
      aria-label={label}
      className={`grid ${columns} divide-x divide-border overflow-hidden rounded-lg border border-border bg-subtle/30`}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0 px-3.5 py-2.5">
          <dt className="text-caption leading-snug text-fg-secondary">{item.label}</dt>
          <dd className="mt-0.5 text-title font-semibold text-fg tabular-nums">{item.value}</dd>
          {item.hint ? (
            <p className="text-caption leading-snug text-fg-muted">{item.hint}</p>
          ) : null}
        </div>
      ))}
    </dl>
  );
}
