const DATE_TIME_FORMAT = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Formats an ISO-8601 timestamp for display; returns null for missing or unparsable input. */
export function formatDateTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : DATE_TIME_FORMAT.format(time);
}
