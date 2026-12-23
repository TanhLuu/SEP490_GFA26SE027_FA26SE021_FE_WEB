const DATE_FORMAT = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeZone: 'Asia/Ho_Chi_Minh',
});

const MONEY_FORMAT = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

/** Formats a monetary amount without a currency label. Returns null for missing input. */
export function formatMoney(amount: number | null | undefined): string | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return null;
  return MONEY_FORMAT.format(amount);
}

/** Amount with its currency, as shown on finance screens: 1.500.000 đ. */
export function formatVnd(amount: number | null | undefined): string {
  const value = formatMoney(amount);
  return value === null ? '—' : `${value} đ`;
}

/** Date without time; null for missing or unparsable input. */
export function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : DATE_FORMAT.format(time);
}

/** Short Vietnamese amount for chart axes and tiles: 950 nghìn, 12,5 tr, 1,2 tỷ. */
export function formatCompactMoney(amount: number | null | undefined): string | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return null;
  const abs = Math.abs(amount);
  const short = (value: number) =>
    new Intl.NumberFormat('vi-VN', { maximumFractionDigits: Math.abs(value) < 100 ? 1 : 0 }).format(
      value,
    );
  if (abs >= 1e9) return `${short(amount / 1e9)} tỷ`;
  if (abs >= 1e6) return `${short(amount / 1e6)} tr`;
  if (abs >= 1e3) return `${short(amount / 1e3)} nghìn`;
  return short(amount);
}
