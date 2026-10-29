import { expect, test } from 'vitest';
import { toPeriod } from '@/features/insights/model/insightsModel';
test('WEB-INSIGHTS-001 [N] inclusive Vietnam date is converted to half-open UTC period', () => {
  expect(toPeriod('2026-10-29', '2026-10-29')).toEqual({
    start: '2026-10-28T17:00:00.000Z',
    end: '2026-10-29T17:00:00.000Z',
  });
});
test('WEB-INSIGHTS-002 [B] permits 366 days but rejects 367 days', () => {
  expect(toPeriod('2024-01-01', '2024-12-31')).not.toBeNull();
  expect(toPeriod('2024-01-01', '2025-01-01')).toBeNull();
});
test('WEB-INSIGHTS-003 [A] reversed or malformed date range is rejected', () => {
  expect(toPeriod('2026-10-30', '2026-10-29')).toBeNull();
  expect(toPeriod('invalid', '2026-10-29')).toBeNull();
});
