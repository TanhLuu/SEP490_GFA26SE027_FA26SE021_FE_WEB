import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonClassName } from './buttonStyles';

/** Building blocks of the Super Admin and association overview pages. Colours come from theme tokens. */

type OverviewTone = 'urgent' | 'normal' | 'calm';

export interface OverviewTodo {
  key: string;
  /** null while loading; 0 or undefined hides the row. */
  count: number | null | undefined;
  title: string;
  meta?: ReactNode;
  to: string;
  action: string;
  tone: OverviewTone;
}

const TODO_TONE: Record<OverviewTone, string> = {
  urgent: 'bg-danger/10 text-danger',
  normal: 'bg-warning/10 text-warning',
  calm: 'bg-success/10 text-success',
};

/** Work waiting for the viewer, most urgent first; rows with nothing to do are hidden. */
export function OverviewTodoList({
  title,
  description,
  items,
  empty,
}: {
  title: string;
  description?: string;
  items: readonly OverviewTodo[];
  empty: string;
}) {
  const loading = items.some((item) => item.count === null);
  const shown = items.filter((item) => typeof item.count === 'number' && item.count > 0);
  const total = shown.reduce((sum, item) => sum + (item.count ?? 0), 0);
  return (
    <section
      aria-labelledby="overview-todo"
      className={`min-w-0 overflow-hidden rounded-xl border bg-surface shadow-card ${total > 0 ? 'border-warning/60' : 'border-border'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 id="overview-todo" className="text-title text-fg">
            {title}
          </h2>
          {description ? <p className="mt-0.5 text-body text-fg-secondary">{description}</p> : null}
        </div>
        {total > 0 ? (
          <span className="rounded-pill bg-warning/10 px-2.5 py-1 text-caption font-semibold text-warning">
            {total} việc
          </span>
        ) : null}
      </div>
      {shown.length > 0 ? (
        <ul>
          {shown.map((item) => (
            <li
              key={item.key}
              className="flex flex-wrap items-center gap-4 border-t border-border/70 px-5 py-3.5 first:border-t-0"
            >
              <span
                className={`grid h-11 min-w-11 shrink-0 place-items-center rounded-lg px-2 text-lg font-semibold tabular-nums ${TODO_TONE[item.tone]}`}
              >
                {item.count}
              </span>
              <div className="min-w-0 flex-[1_1_240px]">
                <p className="text-body font-semibold text-fg">{item.title}</p>
                {item.meta ? (
                  <p
                    className={`mt-0.5 text-caption ${item.tone === 'urgent' ? 'text-danger' : 'text-fg-secondary'}`}
                  >
                    {item.meta}
                  </p>
                ) : null}
              </div>
              <Link to={item.to} className={buttonClassName('outline')}>
                {item.action}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-8 text-center text-body text-fg-secondary">
          {loading ? 'Đang kiểm tra việc cần xử lý…' : empty}
        </p>
      )}
    </section>
  );
}

export interface OverviewDated {
  key: string;
  at: Date;
  /** Show the time as well as the day (events, deadlines with an hour). */
  withTime?: boolean;
  title: string;
  detail?: ReactNode;
  to?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const dayMonth = (at: Date) => `${pad(at.getDate())}/${pad(at.getMonth() + 1)}`;
function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Dated items of the coming days, soonest first; today and overdue items stand out. */
export function OverviewTimeline({
  title,
  items,
  empty,
  children,
}: {
  title: string;
  items: readonly OverviewDated[];
  empty: string;
  children?: ReactNode;
}) {
  const now = new Date();
  const sorted = [...items].sort((a, b) => a.at.getTime() - b.at.getTime());
  return (
    <section
      aria-label={title}
      className="min-w-0 rounded-xl border border-border bg-surface px-5 py-4 shadow-card"
    >
      <h2 className="text-title text-fg">{title}</h2>
      {children}
      {sorted.length === 0 ? (
        <p className="mt-3 text-body text-fg-secondary">{empty}</p>
      ) : (
        <ol className="mt-3 flex flex-col gap-3">
          {sorted.map((item) => {
            const today = sameDay(item.at, now);
            const past = item.at.getTime() < now.getTime() && !today;
            const day = today ? 'HÔM NAY' : past ? 'QUÁ HẠN' : dayMonth(item.at);
            const tone = today || past ? 'bg-danger/10 text-danger' : 'bg-subtle text-fg-secondary';
            const content = (
              <>
                <span
                  className={`w-16 shrink-0 rounded-lg py-1.5 text-center text-caption leading-tight font-semibold ${tone}`}
                >
                  {day}
                  {past ? (
                    <span className="block">{dayMonth(item.at)}</span>
                  ) : item.withTime ? (
                    <span className="block">
                      {pad(item.at.getHours())}:{pad(item.at.getMinutes())}
                    </span>
                  ) : null}
                </span>
                <div className="min-w-0">
                  <p className="text-body font-semibold text-fg">{item.title}</p>
                  {item.detail ? (
                    <p className="mt-0.5 text-caption text-fg-secondary">{item.detail}</p>
                  ) : null}
                </div>
              </>
            );
            return (
              <li key={item.key}>
                {item.to ? (
                  <Link to={item.to} className="flex gap-3 rounded-lg hover:bg-subtle/60">
                    {content}
                  </Link>
                ) : (
                  <div className="flex gap-3">{content}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
