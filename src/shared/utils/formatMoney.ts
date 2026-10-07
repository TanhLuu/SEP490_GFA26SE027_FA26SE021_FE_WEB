const DATE_FORMAT = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' });

/** Formats an amount in its ISO currency (VND has no minor unit). Returns null for missing input. */
export function formatMoney(amount: number | null | undefined, currency: string): string | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return null;
  try {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'VND' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString('vi-VN')} ${currency}`;
  }
}

/** Date without time; null for missing or unparsable input. */
export function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : DATE_FORMAT.format(time);
}
