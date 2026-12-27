const FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function split(value: string | null | undefined) {
  const time = value ? Date.parse(value) : NaN;
  if (Number.isNaN(time)) return null;
  const [day = '', clock = ''] = FORMAT.format(time).split(', ');
  return { day, clock };
}

/**
 * Vietnam time as `dd/MM/yyyy HH:mm`, the one format of the web and the mobile app; null when missing.
 * The space does not break, so a narrow column never splits the hour from its day.
 */
export function formatDateTime(value: string | null | undefined): string | null {
  const at = split(value);
  return at && `${at.day}\u00a0${at.clock}`;
}

/** `dd/MM/yyyy` on the Vietnam calendar; null when missing. */
export function formatDate(value: string | null | undefined): string | null {
  return split(value)?.day ?? null;
}

/** `HH:mm` in Vietnam; null when missing. */
export function formatTime(value: string | null | undefined): string | null {
  return split(value)?.clock ?? null;
}
