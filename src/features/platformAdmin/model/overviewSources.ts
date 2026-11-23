import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

/**
 * One overview source: its data, null while loading, undefined when it cannot be read (no permission, service
 * down). The overview leaves an unreadable tile or row out instead of failing the whole page.
 */
export function useOverviewSource<T>(loader: (signal: AbortSignal) => Promise<T>) {
  const resource = useAsyncResource(loader);
  if (resource.data !== null && resource.data !== undefined) return resource.data;
  return resource.status === 'error' ? undefined : null;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** A day as the Billing finance filter takes it (Vietnam calendar day). */
export function isoDay(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
export const DAY = 86_400_000;

/** Short relative time for activity rows: today's clock time, else the date. */
export function activityTime(value: string) {
  const at = new Date(value);
  const now = new Date();
  const time = `${pad(at.getHours())}:${pad(at.getMinutes())}`;
  if (at.toDateString() === now.toDateString()) return `${time} hôm nay`;
  if (at.toDateString() === addDays(now, -1).toDateString()) return `${time} hôm qua`;
  return `${time} ${pad(at.getDate())}/${pad(at.getMonth() + 1)}`;
}
