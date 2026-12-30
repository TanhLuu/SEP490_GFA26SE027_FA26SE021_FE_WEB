import { useId } from 'react';
import { moneyScale } from '@/shared/utils/formatMoney';
import { periodTotals, type ChartSeries } from './chartSeries';

/**
 * Money over a few periods as one smooth line on the tinted panel of the overview pages. Plain SVG and
 * HTML, so it needs no chart library. Hover or keyboard focus names every part of a period.
 */

/** The next round number above the largest value, so the top gridline reads easily. */
function roundTop(value: number) {
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].find((s) => s * power >= value) ?? 10;
  return step * power;
}

export function TrendChart({
  categories,
  series,
  format,
}: {
  categories: readonly string[];
  series: readonly ChartSeries[];
  format: (value: number) => string;
}) {
  const fillId = useId();
  const totals = periodTotals(categories, series);
  const top = roundTop(Math.max(...totals, 1));
  const scale = moneyScale(top);
  const points = totals.map((total, index) => ({
    x: ((index + 0.5) / totals.length) * 100,
    y: 100 - (total / top) * 100,
  }));
  const line = points.reduce((path, point, index) => {
    const before = points[index - 1];
    if (!before) return `M${point.x},${point.y}`;
    const middle = (before.x + point.x) / 2;
    return `${path} C${middle},${before.y} ${middle},${point.y} ${point.x},${point.y}`;
  }, '');
  const last = totals.length - 1;
  return (
    <div className="flex min-w-0 gap-3 text-[11px] text-fg-secondary">
      <div
        aria-hidden="true"
        className="flex h-44 shrink-0 flex-col justify-between text-right leading-none tabular-nums"
      >
        <span className="-translate-y-1/2">{scale.show(top)}</span>
        <span>{scale.show(top / 2)}</span>
        <span className="translate-y-1/2">0</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative h-44">
          <div
            aria-hidden="true"
            className="absolute inset-0 flex flex-col justify-between border-y border-primary/25"
          >
            <span />
            <span className="border-t border-primary/25" />
            <span />
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible text-primary"
          >
            <defs>
              <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="currentColor" stopOpacity="0.3" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d={`${line} L${points[last]?.x ?? 0},100 L${points[0]?.x ?? 0},100 Z`}
              fill={`url(#${fillId})`}
            />
            <path
              d={line}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <ol className="absolute inset-0 flex">
            {categories.map((category, index) => {
              const y = points[index]?.y ?? 100;
              return (
                <li
                  key={category}
                  tabIndex={0}
                  aria-label={`${category}: ${series
                    .map((item) => `${item.label} ${format(item.values[index] ?? 0)}`)
                    .join(', ')}${series.length > 1 ? `, tổng ${format(totals[index] ?? 0)}` : ''}`}
                  className="group relative min-w-0 flex-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
                >
                  <span className="absolute inset-y-0 left-1/2 hidden w-px bg-primary/40 group-hover:block group-focus-visible:block" />
                  <span
                    className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
                      index === last
                        ? 'h-3.5 w-3.5 border-white bg-primary ring-4 ring-primary/20'
                        : 'h-2.5 w-2.5 border-primary bg-surface group-hover:bg-primary'
                    }`}
                    style={{ top: `${y}%` }}
                  />
                  <div
                    role="tooltip"
                    className={`pointer-events-none absolute z-10 hidden w-max min-w-40 rounded-md bg-surface px-3 py-2 text-caption text-fg shadow-overlay group-hover:block group-focus-visible:block ${
                      index < 2
                        ? 'left-1/2'
                        : index > last - 2
                          ? 'right-1/2'
                          : 'left-1/2 -translate-x-1/2'
                    }`}
                    style={{ bottom: `calc(${100 - y}% + 14px)` }}
                  >
                    <p className="font-semibold">{category}</p>
                    {series.map((item) => (
                      <p key={item.key} className="mt-0.5 flex items-center gap-1.5">
                        <span className="text-fg-secondary">{item.label}</span>
                        <span className="ml-auto pl-3 font-semibold tabular-nums">
                          {format(item.values[index] ?? 0)}
                        </span>
                      </p>
                    ))}
                    {series.length > 1 ? (
                      <p className="mt-1 flex border-t border-border pt-1 font-semibold">
                        Tổng
                        <span className="ml-auto pl-3 tabular-nums">
                          {format(totals[index] ?? 0)}
                        </span>
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        <ol className="mt-2.5 flex" aria-hidden="true">
          {categories.map((category, index) => (
            <li
              key={category}
              className={`flex-1 truncate text-center ${index === last ? 'font-semibold text-fg' : ''}`}
            >
              {category}
            </li>
          ))}
        </ol>
        <p className="mt-2 text-right">Đơn vị: {scale.label}</p>
      </div>
    </div>
  );
}

/** The same numbers as the chart, for reading exact amounts. */
export function TrendTable({
  categories,
  series,
  format,
  caption,
}: {
  categories: readonly string[];
  series: readonly ChartSeries[];
  format: (value: number) => string;
  caption: string;
}) {
  const totals = periodTotals(categories, series);
  const cell = 'py-1.5 text-right';
  // The shared table style paints header cells white; on the tinted panel they stay clear.
  const head = 'bg-transparent! py-1.5 font-medium text-fg-secondary!';
  return (
    <table className="w-full text-left text-body text-fg tabular-nums">
      <caption className="sr-only">{caption}</caption>
      <thead className="text-caption text-fg-secondary">
        <tr className="border-b border-primary/25">
          <th className={head}>Tháng</th>
          {series.map((item) => (
            <th key={item.key} className={`${head} text-right`}>
              {item.label}
            </th>
          ))}
          {series.length > 1 ? <th className={`${head} text-right`}>Tổng</th> : null}
        </tr>
      </thead>
      <tbody>
        {categories.map((category, index) => (
          <tr key={category} className="border-b border-primary/25 last:border-0">
            <td className="py-1.5">{category}</td>
            {series.map((item) => (
              <td key={item.key} className={cell}>
                {format(item.values[index] ?? 0)}
              </td>
            ))}
            {series.length > 1 ? (
              <td className={`${cell} font-semibold`}>{format(totals[index] ?? 0)}</td>
            ) : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
