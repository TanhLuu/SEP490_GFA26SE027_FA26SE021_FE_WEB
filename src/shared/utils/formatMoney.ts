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

/** One unit for every column of a money chart, so the labels stay short and compare at a glance. */
export function moneyScale(largest: number): { label: string; show: (amount: number) => string } {
  const [divisor, label] =
    largest >= 1e10
      ? [1e9, 'tỷ đồng']
      : largest >= 1e7
        ? [1e6, 'triệu đồng']
        : largest >= 1e3
          ? [1e3, 'nghìn đồng']
          : [1, 'đồng'];
  const format = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
  return { label, show: (amount) => format.format(amount / divisor) };
}
