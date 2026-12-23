import { formatDeadline } from './documentRequest';

/** Days the platform has to review a submission before the queue calls it late. A warning only. */
export const REVIEW_DAYS = 7;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Whole days, or whole hours in the last (or first) day, so the text never promises more time than there is. */
function span(time: number): string {
  if (time >= DAY) return `${Math.floor(time / DAY)} ngày`;
  return time >= HOUR ? `${Math.floor(time / HOUR)} giờ` : 'dưới 1 giờ';
}

/** When the platform has to decide a submission and the time left, counted from its latest submission to the minute. */
export function reviewWait(
  submittedAt: string | null | undefined,
): { text: string; tone: 'normal' | 'soon' | 'late' } | null {
  const from = submittedAt ? Date.parse(submittedAt) : NaN;
  if (Number.isNaN(from)) return null;
  const due = from + REVIEW_DAYS * DAY;
  const left = due - Date.now();
  const deadline = `Hạn duyệt: ${formatDeadline(new Date(due).toISOString())}`;
  if (left < 0) return { text: `${deadline} · quá hạn ${span(-left)}`, tone: 'late' };
  return { text: `${deadline} · còn ${span(left)}`, tone: left <= 2 * DAY ? 'soon' : 'normal' };
}
