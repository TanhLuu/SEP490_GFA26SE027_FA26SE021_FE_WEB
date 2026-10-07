/**
 * `<input type="datetime-local">` works in the browser's local time without a zone. Backend
 * timestamps are UTC ISO-8601, so values are converted at the form boundary only.
 */
const pad = (value: number) => String(value).padStart(2, '0');

/** ISO-8601 instant → `YYYY-MM-DDTHH:mm` in local time (empty for missing/invalid input). */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/** Local `datetime-local` value → UTC ISO-8601 instant, or null when empty/invalid. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isBefore(first: string | null, second: string | null): boolean {
  return !!first && !!second && Date.parse(first) < Date.parse(second);
}
