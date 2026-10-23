import { describe, expect, it, vi } from 'vitest';
import { fromLocalInput, toLocalInput } from '@/features/community/model/dateTime';
import { defaultPeriodDays, toPeriod } from '@/features/insights/model/insightsModel';
import { formatDateTime } from '@/shared/utils/formatDateTime';

describe('Lịch nghiệp vụ theo giờ Việt Nam', () => {
  it('round-trips picker fields as UTC+7 and rejects invalid calendar dates', () => {
    expect(toLocalInput('2026-10-31T17:30:00Z')).toBe('2026-11-01T00:30');
    expect(fromLocalInput('2026-11-01T00:30')).toBe('2026-10-31T17:30:00.000Z');
    expect(fromLocalInput('2026-02-30T09:00')).toBeNull();
    expect(fromLocalInput('2026-11-01T00:30Z')).toBeNull();
    expect(formatDateTime('2026-10-31T17:30:00Z')).toContain('00:30');
  });
  it('uses Vietnam midnight for report bounds and the current calendar day', () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-10-31T18:00:00Z'));
    try {
      expect(defaultPeriodDays(1)).toEqual({ from: '2026-11-01', to: '2026-11-01' });
      expect(toPeriod('2026-11-01', '2026-11-01')).toEqual({
        start: '2026-10-31T17:00:00.000Z',
        end: '2026-11-01T17:00:00.000Z',
      });
    } finally {
      vi.restoreAllMocks();
    }
  });
});
