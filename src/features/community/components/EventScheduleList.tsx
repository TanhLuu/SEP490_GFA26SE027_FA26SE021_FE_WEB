import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { EventScheduleDto } from '../model/eventContracts';

const TIME = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const DAY = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

/**
 * Agenda ordered as the Backend returns it (sort order, then start time). `compact` shows only the
 * hours when the whole agenda is on one day (the date is already in the event's facts).
 */
export function EventScheduleList({
  schedule,
  compact = false,
}: {
  schedule: readonly EventScheduleDto[];
  compact?: boolean;
}) {
  if (schedule.length === 0) {
    return <p className="text-body text-fg-muted">Chưa có chương trình chi tiết.</p>;
  }
  const oneDay = new Set(schedule.map((item) => DAY.format(Date.parse(item.startsAt)))).size === 1;
  const when = (item: EventScheduleDto) =>
    compact && oneDay
      ? `${TIME.format(Date.parse(item.startsAt))} – ${TIME.format(Date.parse(item.endsAt))}`
      : `${formatDateTime(item.startsAt)} – ${TIME.format(Date.parse(item.endsAt))}`;
  return (
    <ol className="flex flex-col divide-y divide-border">
      {schedule.map((item) => (
        <li
          key={item.scheduleItemId}
          className={`flex flex-col gap-1 sm:flex-row sm:gap-4 ${compact ? 'py-2.5' : 'py-3'}`}
        >
          <p
            className={`shrink-0 text-body font-medium text-fg tabular-nums ${compact && oneDay ? 'sm:w-32' : 'sm:w-56'}`}
          >
            {when(item)}
          </p>
          <div className="min-w-0">
            <p className="text-body font-semibold text-fg">{item.title}</p>
            {item.description ? (
              <p className="whitespace-pre-wrap text-body text-fg-secondary">{item.description}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
