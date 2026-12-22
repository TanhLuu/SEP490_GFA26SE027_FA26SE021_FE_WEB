/** Days the platform has to review a submission before the queue calls it late. A warning only. */
export const REVIEW_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

/** How long a submission has waited for the platform, counted from its latest submission to the minute. */
export function reviewWait(
  submittedAt: string | null | undefined,
): { text: string; late: boolean } | null {
  const from = submittedAt ? Date.parse(submittedAt) : NaN;
  if (Number.isNaN(from)) return null;
  const waited = Math.max(0, Date.now() - from);
  const days = Math.floor(waited / DAY);
  if (waited > REVIEW_DAYS * DAY)
    return { text: `Quá hạn xử lý · đã chờ ${days} ngày`, late: true };
  return { text: days === 0 ? 'Đã chờ chưa đến 1 ngày' : `Đã chờ ${days} ngày`, late: false };
}
