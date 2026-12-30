export interface ChartSeries {
  key: string;
  label: string;
  values: readonly number[];
}

/** What every series adds up to in each period. */
export const periodTotals = (categories: readonly string[], series: readonly ChartSeries[]) =>
  categories.map((_, index) => series.reduce((sum, item) => sum + (item.values[index] ?? 0), 0));
