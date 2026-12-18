import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from './Icon';

/**
 * Overview figures and charts, drawn with plain HTML so they follow the design tokens and need
 * no chart library. Colors come from validated token pairs (blue-600 / amber-600: CVD-safe and
 * 3:1 on the surface); text always stays in the text inks.
 */

/** Fixed series slots, assigned in order and never cycled. */
const SERIES_FILL = ['bg-blue-600', 'bg-amber-600'] as const;

export type StatDelta = { value: string; direction: 'up' | 'down' | 'flat'; good: boolean };

/** One figure: label, value, optional change against a named period and a hint line. */
export function StatTile({
  label,
  value,
  delta,
  hint,
  icon,
  to,
}: {
  label: string;
  value: ReactNode;
  delta?: StatDelta | null;
  hint?: ReactNode;
  icon?: IconName;
  to?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-caption font-medium text-fg-secondary">{label}</p>
        {icon ? (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-subtle text-fg-secondary">
            <Icon name={icon} className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-[26px] leading-8 font-semibold tracking-tight text-fg">{value}</p>
      <div className="mt-1 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-0.5 text-caption">
        {delta ? (
          <span
            className={`inline-flex items-center gap-0.5 font-semibold ${
              delta.direction === 'flat'
                ? 'text-fg-secondary'
                : delta.good
                  ? 'text-success'
                  : 'text-danger'
            }`}
          >
            <span aria-hidden="true">
              {delta.direction === 'up' ? '▲' : delta.direction === 'down' ? '▼' : '■'}
            </span>
            {delta.value}
          </span>
        ) : null}
        {hint ? <span className="text-fg-secondary">{hint}</span> : null}
      </div>
    </>
  );
  const className =
    'block rounded-xl border border-border bg-surface px-4 py-3.5 shadow-card transition-colors';
  return to ? (
    <Link to={to} className={`${className} hover:border-border-strong`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

/** A card with a title, an optional subtitle and an optional action on the right. */
export function ChartCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={`flex min-w-0 flex-col rounded-xl border border-border bg-surface px-5 py-4 shadow-card ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-title text-fg">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-caption text-fg-secondary">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export interface ChartSeries {
  key: string;
  label: string;
  values: readonly number[];
}

/** A round axis top above the largest value, so the ticks read as whole steps. */
function niceMax(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= value) ?? 10;
  return step * power;
}

/**
 * Stacked columns over a few periods (one column per category). Hover or keyboard focus on a
 * column shows every part and the total; a legend names the series when there are two or more,
 * and the same numbers are available as a table.
 */
export function StackedColumnChart({
  categories,
  series,
  format,
  formatAxis = format,
  caption,
  height = 200,
}: {
  categories: readonly string[];
  series: readonly ChartSeries[];
  format: (value: number) => string;
  formatAxis?: (value: number) => string;
  caption: string;
  height?: number;
}) {
  const totals = categories.map((_, index) =>
    series.reduce((sum, item) => sum + (item.values[index] ?? 0), 0),
  );
  const top = niceMax(Math.max(0, ...totals));
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((share) => share * top);
  const empty = totals.every((total) => total === 0);
  return (
    <figure className="flex flex-col gap-3">
      {series.length > 1 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-fg-secondary">
          {series.map((item, index) => (
            <li key={item.key} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-sm ${SERIES_FILL[index]}`} />
              {item.label}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex gap-2" aria-hidden={empty}>
        <div
          className="flex shrink-0 flex-col justify-between text-right text-[11px] leading-none text-fg-muted"
          style={{ height }}
        >
          {ticks.map((tick) => (
            <span key={tick} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {formatAxis(tick)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height }}>
            {ticks.map((tick, index) => (
              <span
                key={tick}
                className="absolute inset-x-0 h-px bg-border"
                style={{ top: `${(index / (ticks.length - 1)) * 100}%` }}
              />
            ))}
          </div>
          <ol className="relative flex" style={{ height }}>
            {categories.map((category, index) => {
              const total = totals[index] ?? 0;
              const parts = series
                .map((item, slot) => ({ item, slot, value: item.values[index] ?? 0 }))
                .filter((part) => part.value > 0);
              return (
                <li
                  key={category}
                  tabIndex={0}
                  aria-label={`${category}: ${series
                    .map((item) => `${item.label} ${format(item.values[index] ?? 0)}`)
                    .join(', ')}${series.length > 1 ? `, tổng ${format(total)}` : ''}`}
                  className="group relative flex flex-1 flex-col-reverse items-center rounded-md outline-none hover:bg-subtle/70 focus-visible:bg-subtle focus-visible:ring-2 focus-visible:ring-focus/40"
                >
                  <div
                    className="flex w-full max-w-6 flex-col-reverse gap-0.5"
                    style={{ height: `${(total / top) * 100}%` }}
                  >
                    {parts.map((part, order) => (
                      <span
                        key={part.item.key}
                        className={`w-full ${SERIES_FILL[part.slot]} ${
                          order === parts.length - 1 ? 'rounded-t' : ''
                        }`}
                        style={{ flexGrow: part.value, flexBasis: 0, minHeight: 2 }}
                      />
                    ))}
                  </div>
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden w-max min-w-36 -translate-x-1/2 rounded-lg border border-border bg-surface px-3 py-2 text-caption shadow-card group-hover:block group-focus-visible:block"
                  >
                    <p className="font-semibold text-fg">{category}</p>
                    {series.map((item, slot) => (
                      <p key={item.key} className="mt-0.5 flex items-center gap-1.5 text-fg">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-sm ${SERIES_FILL[slot]}`}
                        />
                        <span className="text-fg-secondary">{item.label}</span>
                        <span className="ml-auto pl-3 font-semibold">
                          {format(item.values[index] ?? 0)}
                        </span>
                      </p>
                    ))}
                    {series.length > 1 ? (
                      <p className="mt-1 flex border-t border-border pt-1 font-semibold text-fg">
                        Tổng<span className="ml-auto pl-3">{format(total)}</span>
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
          <ol className="mt-2 flex text-[11px] text-fg-secondary" aria-hidden="true">
            {categories.map((category) => (
              <li key={category} className="flex-1 truncate text-center">
                {category}
              </li>
            ))}
          </ol>
        </div>
      </div>
      {empty ? (
        <p className="text-caption text-fg-secondary">Chưa có khoản thu nào trong giai đoạn này.</p>
      ) : null}
      <details className="text-caption text-fg-secondary">
        <summary className="cursor-pointer select-none hover:text-fg">Xem dạng bảng</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border">
              <th className="py-1 font-semibold">Kỳ</th>
              {series.map((item) => (
                <th key={item.key} className="py-1 text-right font-semibold">
                  {item.label}
                </th>
              ))}
              {series.length > 1 ? <th className="py-1 text-right font-semibold">Tổng</th> : null}
            </tr>
          </thead>
          <tbody>
            {categories.map((category, index) => (
              <tr key={category} className="border-b border-border last:border-0">
                <td className="py-1">{category}</td>
                {series.map((item) => (
                  <td key={item.key} className="py-1 text-right tabular-nums text-fg">
                    {format(item.values[index] ?? 0)}
                  </td>
                ))}
                {series.length > 1 ? (
                  <td className="py-1 text-right font-semibold tabular-nums text-fg">
                    {format(totals[index] ?? 0)}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
