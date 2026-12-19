import { expect, test } from 'vitest';
import {
  activityTrend,
  classificationLabel,
  careLabel,
  delta,
  percent,
} from '@/features/insights/model/engagementFlags';
import { notificationTarget } from '@/features/notification/model/notifications';

test('WEB-INSIGHTS-004 [N] classification badge and probability are shown in words', () => {
  const flag = {
    classification: 'NEEDS_ATTENTION' as const,
    probability: 0.814,
    reasons: [],
    activities: [],
    daysToTermEnd: 10,
    alreadyRenewed: false,
    evaluatedAt: '2026-11-08T03:00:00Z',
  };
  expect(classificationLabel(flag)).toEqual({ label: 'Cần quan tâm', tone: 'danger' });
  expect(classificationLabel(null).label).toBe('Chưa phân loại');
  expect(careLabel({ ...flag, carePriority: 3 })).toBe('Ưu tiên rất cao');
  expect(careLabel({ ...flag, carePriority: 2 })).toBe('Ưu tiên cao');
  expect(careLabel({ ...flag, carePriority: 1 })).toBe('Theo dõi');
  expect(careLabel({ ...flag, alreadyRenewed: true })).toBeNull();
  expect(percent(flag.probability)).toBe('81%');
});
test('WEB-INSIGHTS-005 [B] activity trend compares the previous thirty days; not applicable stays explicit', () => {
  expect(activityTrend(0, 3)).toBe('3 → 0 ↓');
  expect(activityTrend(2, null)).toBe('0 → 2 ↑');
  expect(activityTrend(1, 1)).toBe('1 → 1 =');
  expect(activityTrend(null, 2)).toBe('Không áp dụng');
});
test('WEB-INSIGHTS-006 [N] summary deltas and the alert link open the members needing attention', () => {
  expect(delta(5, 3, 'tháng trước')).toBe('+2 so với tháng trước');
  expect(delta(3, 3, 'tháng trước')).toBe('Không đổi so với tháng trước');
  expect(delta(3, null, 'tháng trước')).toBe('');
  expect(
    notificationTarget('/association', { objectType: 'MEMBER_ENGAGEMENT', objectId: 'tenant-a' }),
  ).toBe('/association/insights/engagement?classification=NEEDS_ATTENTION');
  expect(
    notificationTarget('/business', { objectType: 'MEMBER_ENGAGEMENT', objectId: 'tenant-a' }),
  ).toBeNull();
});
