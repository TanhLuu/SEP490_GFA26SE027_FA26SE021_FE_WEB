import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { EventScheduleDto } from '../model/eventContracts';

const TIME = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

/** Agenda ordered as the Backend returns it (sort order, then start time). */
export function EventScheduleList({ schedule }: { schedule: readonly EventScheduleDto[] }) {
  if (schedule.length === 0) {
    return <p className="text-body text-fg-muted">Chưa có chương trình chi tiết.</p>;
  }
  return (
    <ol className="flex flex-col divide-y divide-border">
      {schedule.map((item) => (
        <li key={item.scheduleItemId} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-4">
          <p className="shrink-0 text-body font-medium text-fg sm:w-56">
            {formatDateTime(item.startsAt)} – {TIME.format(Date.parse(item.endsAt))}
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
