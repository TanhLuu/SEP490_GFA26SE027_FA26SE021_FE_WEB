import { useState } from 'react';
import { defaultPeriodDays, toPeriod } from './insightsModel';

/** Inclusive period chosen on a page (session state only); the Backend receives [start, end). */
export function usePeriod(days = 30, initial?: { from: string; to: string }) {
  const [range, setRange] = useState(() =>
    initial && toPeriod(initial.from, initial.to) ? initial : defaultPeriodDays(days),
  );
  // PeriodControls only applies valid ranges, so the fallback is never used in practice.
  const period = toPeriod(range.from, range.to) ?? {
    start: new Date(0).toISOString(),
    end: new Date(0).toISOString(),
  };
  return { range, period, apply: (from: string, to: string) => setRange({ from, to }) };
}
