/** Form calendar values are always Vietnam time; APIs carry UTC instants. */
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const time = Date.parse(iso);
  return Number.isFinite(time) ? new Date(time + VIETNAM_OFFSET_MS).toISOString().slice(0, 16) : '';
}

export function fromLocalInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)) return null;
  const date = new Date(`${value}+07:00`);
  if (!Number.isFinite(date.getTime()) || toLocalInput(date.toISOString()) !== value.slice(0, 16))
    return null;
  return date.toISOString();
}

export function isBefore(first: string | null, second: string | null): boolean {
  return !!first && !!second && Date.parse(first) < Date.parse(second);
}
