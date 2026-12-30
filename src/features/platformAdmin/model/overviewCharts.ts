import { financeApi } from '@/features/payment';
import type { FigureDelta } from '@/shared/ui/Overview';
import { isoDay } from './overviewSources';

export interface RevenueTrend {
  labels: string[];
  membership: number[];
  events: number[];
}

/** The six Vietnam calendar months up to this one: first and last day, and a short label. */
export function lastMonths(now: Date, count = 6) {
  return Array.from({ length: count }, (_, index) => {
    const first = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    return {
      from: isoDay(first),
      to: isoDay(last),
      label: `T${first.getMonth() + 1}/${String(first.getFullYear()).slice(2)}`,
    };
  });
}

/** What the associations collected (membership and event fees) in each of the last six months. */
export async function loadRevenueTrend(signal: AbortSignal): Promise<RevenueTrend> {
  const months = lastMonths(new Date());
  const reports = await Promise.all(
    months.map((month) =>
      financeApi.associationRevenue(
        { iamScopeType: 'PLATFORM', fromDate: month.from, toDate: month.to, page: 1, pageSize: 1 },
        signal,
      ),
    ),
  );
  const totals = reports.map(
    (report) => (report.totals ?? {}) as { membershipRevenue?: number; eventRevenue?: number },
  );
  return {
    labels: months.map((month) => month.label),
    membership: totals.map((total) => Number(total.membershipRevenue ?? 0)),
    events: totals.map((total) => Number(total.eventRevenue ?? 0)),
  };
}

/** Change of this period against the previous one, for a figure; null without a base to compare. */
export function percentChange(
  current: number,
  previous: number,
  upIsGood = true,
): FigureDelta | null {
  if (previous <= 0) return null;
  const change = ((current - previous) / previous) * 100;
  const rounded = Math.round(change);
  return {
    value: `${rounded > 0 ? '+' : ''}${rounded}% so với tháng trước`,
    direction: rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat',
    good: rounded >= 0 === upIsGood,
  };
}
