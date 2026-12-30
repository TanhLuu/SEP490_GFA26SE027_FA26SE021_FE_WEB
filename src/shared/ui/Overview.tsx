import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { TrendChart, TrendTable } from './Charts';
import { periodTotals, type ChartSeries } from './chartSeries';
import { Icon } from './Icon';

/**
 * Building blocks of the Super Admin and association overview pages: a tinted money panel that carries
 * the page, a few standing facts beside it, then the work and the dates.
 */

/**
 * A wide column and a narrow one, each stacked on its own so tiles never leave holes. On a small
 * screen both flow into one column with the work first.
 */
export function OverviewBoard({ main, side }: { main?: ReactNode; side: ReactNode }) {
  const column = 'contents xl:flex xl:min-w-0 xl:flex-col xl:gap-4';
  return (
    <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_348px] xl:items-start">
      <div className={column}>{main}</div>
      <div className={column}>{side}</div>
    </div>
  );
}

/** One white tile with a name; its page opens from the round arrow in the corner. */
export function OverviewTile({
  title,
  action,
  className = '',
  children,
}: {
  title: string;
  action?: { label: string; to: string };
  className?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={`min-w-0 rounded-xl bg-surface p-5 md:p-6 ${className}`}
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={headingId} className="text-title font-semibold text-fg">
          {title}
        </h2>
        {action ? (
          <Link
            to={action.to}
            aria-label={action.label}
            title={action.label}
            className="-my-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-subtle text-primary transition-colors hover:bg-primary hover:text-white focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:outline-none"
          >
            <Icon name="arrowRight" className="h-4 w-4 -rotate-45" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export type FigureDelta = { value: string; direction: 'up' | 'down' | 'flat'; good: boolean };

/** One large figure with its unit, and what it means underneath. */
export function OverviewFigure({
  value,
  unit,
  hint,
}: {
  value: ReactNode;
  unit?: string;
  hint?: ReactNode;
}) {
  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-2 text-[44px] leading-none font-semibold tracking-tight text-fg">
        {value}
        {unit ? (
          <span className="text-body font-normal tracking-normal text-fg-secondary">{unit}</span>
        ) : null}
      </p>
      {hint ? <p className="mt-2 text-body text-fg-secondary">{hint}</p> : null}
    </div>
  );
}

/** The tinted panel: money of the current month, its parts, and the months that led to it. */
export function OverviewMoney({
  title,
  action,
  caption,
  note,
  delta,
  categories,
  series,
  format,
  pending,
}: {
  title: string;
  action: { label: string; to: string };
  /** Names the table of the same numbers. */
  caption: string;
  note: string;
  delta?: FigureDelta | null;
  categories: readonly string[];
  series: readonly ChartSeries[];
  format: (value: number) => string;
  /** Said in place of the figures while they load or cannot be read. */
  pending?: string;
}) {
  const headingId = useId();
  const [table, setTable] = useState(false);
  const totals = periodTotals(categories, series);
  const current = totals.at(-1) ?? 0;
  const any = totals.some((total) => total > 0);
  const quiet =
    'inline-flex h-9 items-center rounded-md border border-primary/30 px-3.5 text-caption font-medium text-fg transition-colors hover:bg-white/60 focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:outline-none';
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col rounded-xl bg-[linear-gradient(135deg,#c4ead8,#e4f6ed)] p-5 text-fg md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 id={headingId} className="text-title font-semibold text-fg">
          {title}
        </h2>
        <div className="flex flex-wrap gap-2">
          {!pending && any ? (
            <button type="button" className={quiet} onClick={() => setTable((open) => !open)}>
              {table ? 'Xem biểu đồ' : 'Xem dạng bảng'}
            </button>
          ) : null}
          <Link to={action.to} className={quiet}>
            {action.label}
          </Link>
        </div>
      </div>
      {pending ? (
        <p className="mt-4 min-h-44 text-body text-fg-secondary">{pending}</p>
      ) : (
        <div className="mt-5 grid flex-1 gap-x-10 gap-y-6 md:grid-cols-[minmax(200px,auto)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col">
            <p className="text-[44px] leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums">
              {current.toLocaleString('vi-VN')}
              <span className="ml-1.5 text-title font-normal tracking-normal text-fg-secondary">
                đ
              </span>
            </p>
            {delta ? (
              <p
                className={`mt-3 w-fit rounded-full px-3 py-1 text-caption font-semibold ${
                  delta.direction === 'flat' || !delta.good
                    ? 'bg-white/70 text-fg'
                    : 'bg-primary text-white'
                }`}
              >
                {delta.value}
              </p>
            ) : null}
            {series.length > 1 && current > 0 ? (
              <ul className="mt-6 space-y-2 text-body">
                {series.map((item) => (
                  <li key={item.key} className="flex justify-between gap-6">
                    <span className="text-fg-secondary">{item.label}</span>
                    <span className="font-semibold tabular-nums">
                      {format(item.values.at(-1) ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-auto max-w-56 pt-6 text-caption text-fg-secondary">{note}</p>
          </div>
          {!any ? (
            <p className="self-center text-body text-fg-secondary">
              Chưa có khoản thu nào trong giai đoạn này.
            </p>
          ) : table ? (
            <TrendTable categories={categories} series={series} format={format} caption={caption} />
          ) : (
            <TrendChart categories={categories} series={series} format={format} />
          )}
        </div>
      )}
    </section>
  );
}

export interface OverviewTodo {
  key: string;
  /** null while loading; 0 or undefined hides the row. */
  count: number | null | undefined;
  title: string;
  meta?: ReactNode;
  to: string;
  action: string;
  urgent?: boolean;
}

/** Work waiting for the viewer, most urgent first; rows with nothing to do are hidden. */
export function OverviewTodoList({
  title,
  items,
  empty,
  wide = false,
}: {
  title: string;
  items: readonly OverviewTodo[];
  empty: string;
  /** In the wide column: two rows side by side. */
  wide?: boolean;
}) {
  const loading = items.some((item) => item.count === null);
  const shown = items.filter((item) => typeof item.count === 'number' && item.count > 0);
  return (
    <OverviewTile title={title} className="max-xl:-order-1">
      {shown.length > 0 ? (
        <ul className={`-mx-3 -mb-3 ${wide ? 'md:grid md:grid-cols-2 md:gap-x-2' : ''}`}>
          {shown.map((item) => (
            <li key={item.key}>
              <Link
                to={item.to}
                className="group flex items-start gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-subtle focus-visible:bg-subtle focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:outline-none"
              >
                <span
                  className={`grid h-12 min-w-12 shrink-0 place-items-center rounded-lg px-2 text-h3 font-semibold tabular-nums ${
                    item.urgent ? 'bg-danger/10 text-danger' : 'bg-primary-subtle text-primary'
                  }`}
                >
                  {item.count}
                </span>
                <span className="min-w-0 flex-1 self-center">
                  <span className="block text-body font-semibold text-fg">{item.title}</span>
                  {item.meta ? (
                    <span className="mt-0.5 block text-body text-fg-secondary">{item.meta}</span>
                  ) : null}
                </span>
                <span className="sr-only">{item.action}</span>
                <Icon
                  name="chevronRight"
                  className="mt-4 h-4 w-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : loading ? (
        <p className="text-body text-fg-secondary">Đang kiểm tra việc cần xử lý…</p>
      ) : (
        <p className="flex items-center gap-3 text-body text-fg-secondary">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-subtle text-primary">
            <Icon name="check" className="h-5 w-5" />
          </span>
          {empty}
        </p>
      )}
    </OverviewTile>
  );
}

export interface OverviewDated {
  key: string;
  at: Date;
  /** Show the time as well as the day (events, deadlines with an hour). */
  withTime?: boolean;
  title: string;
  detail?: ReactNode;
  /** How many registered, and out of how many places when the event has a limit. */
  registered?: { count: number; places?: number | null };
  to: string;
  /** Shortcuts shown only on the day itself. */
  todayLinks?: readonly { label: string; to: string }[];
}

const pad = (n: number) => String(n).padStart(2, '0');
const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const AGENDA_ROWS = 6;

function Registered({ count, places }: { count: number; places?: number | null }) {
  if (!places)
    return <p className="shrink-0 text-body text-fg-secondary tabular-nums">{count} đăng ký</p>;
  const full = count >= places;
  return (
    <div className="w-28 shrink-0 pt-0.5">
      <p className="text-caption text-fg-secondary tabular-nums">
        <strong className="font-semibold text-fg">
          {count}/{places}
        </strong>{' '}
        {full ? 'đã đủ chỗ' : 'đăng ký'}
      </p>
      <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border">
        <div
          className={`h-full rounded-full ${full ? 'bg-warning' : 'bg-primary'}`}
          style={{ width: `${Math.min(100, (count / places) * 100)}%` }}
        />
      </div>
    </div>
  );
}

/** Dated items grouped by day, soonest first; today and overdue days are named. */
export function OverviewAgenda({
  title,
  items,
  empty,
  action,
}: {
  title: string;
  items: readonly OverviewDated[];
  empty: string;
  action?: { label: string; to: string };
}) {
  const [all, setAll] = useState(false);
  const now = new Date();
  const sorted = [...items].sort((a, b) => a.at.getTime() - b.at.getTime());
  const visible = all ? sorted : sorted.slice(0, AGENDA_ROWS);
  const days: { key: string; at: Date; rows: OverviewDated[] }[] = [];
  for (const item of visible) {
    const key = item.at.toDateString();
    const last = days.at(-1);
    if (last?.key === key) last.rows.push(item);
    else days.push({ key, at: item.at, rows: [item] });
  }
  return (
    <OverviewTile title={title} action={action}>
      {days.length === 0 ? (
        <p className="text-body text-fg-secondary">{empty}</p>
      ) : (
        <ol className="space-y-5">
          {days.map((day) => {
            const today = day.key === now.toDateString();
            const past = !today && day.at.getTime() < now.getTime();
            return (
              <li key={day.key} className="flex gap-4">
                <p
                  className={`grid h-16 w-16 shrink-0 content-center justify-items-center rounded-lg ${
                    past
                      ? 'bg-danger/10 text-danger'
                      : today
                        ? 'bg-primary text-white'
                        : 'bg-primary-subtle text-primary'
                  }`}
                >
                  <span className="text-title leading-6 font-semibold tabular-nums">
                    {pad(day.at.getDate())}/{pad(day.at.getMonth() + 1)}
                  </span>
                  <span className="text-[11px] leading-4">
                    {today ? 'Hôm nay' : past ? 'Quá hạn' : WEEKDAYS[day.at.getDay()]}
                  </span>
                </p>
                <ul className="min-w-0 flex-1 space-y-4 pt-2">
                  {day.rows.map((item) => (
                    <li key={item.key} className="flex flex-wrap items-start gap-x-4 gap-y-2">
                      <div className="min-w-0 flex-[1_1_200px]">
                        <Link
                          to={item.to}
                          className="text-body font-semibold text-fg hover:text-primary hover:underline"
                        >
                          {item.title}
                        </Link>
                        {item.withTime || item.detail ? (
                          <p className="mt-0.5 text-body text-fg-secondary">
                            {item.withTime
                              ? `${pad(item.at.getHours())}:${pad(item.at.getMinutes())}`
                              : null}
                            {item.withTime && item.detail ? ' · ' : null}
                            {item.detail}
                          </p>
                        ) : null}
                        {today && item.todayLinks ? (
                          <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                            {item.todayLinks.map((link) => (
                              <Link
                                key={link.to}
                                to={link.to}
                                className="text-body font-medium text-primary hover:underline"
                              >
                                {link.label}
                              </Link>
                            ))}
                          </p>
                        ) : null}
                      </div>
                      {item.registered ? <Registered {...item.registered} /> : null}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      )}
      {sorted.length > AGENDA_ROWS ? (
        <button
          type="button"
          onClick={() => setAll((open) => !open)}
          className="mt-5 text-body font-medium text-primary hover:underline"
        >
          {all ? 'Thu gọn' : `Xem thêm ${sorted.length - AGENDA_ROWS} mốc`}
        </button>
      ) : null}
    </OverviewTile>
  );
}
