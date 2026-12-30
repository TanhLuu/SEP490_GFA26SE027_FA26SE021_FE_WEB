import { expect, test } from 'vitest';
import {
  activityChange,
  activityHeadline,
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
test('WEB-INSIGHTS-005 [B] an activity is told in words and compared with the month before; not applicable stays explicit', () => {
  expect(activityHeadline('EVENTS_ATTENDED', 2, 9)).toBe('Dự 2 trong 9 sự kiện');
  expect(activityHeadline('COMMUNITY_PARTICIPATIONS', 0, 5)).toBe('Tham gia 0 trong 5 lượt');
  expect(activityHeadline('B2B_POSTS_PUBLISHED', 1)).toBe('Đăng 1 bài');
  expect(activityHeadline('B2B_CONNECTIONS_MADE', 0, null)).toBe('Có 0 kết nối mới');
  expect(activityHeadline('EVENTS_ATTENDED', null, 0)).toBe('Không áp dụng');
  expect(activityChange(2, 1)).toBe('↑ Tăng so với tháng trước');
  expect(activityChange(0, 3)).toBe('↓ Giảm so với tháng trước');
  expect(activityChange(1, 1)).toBe('Bằng tháng trước');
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
