import { expect, test } from 'vitest';
import {
  priorMembershipNote,
  terminationImpact,
} from '@/features/membership/model/membershipEndings';

const now = Date.parse('2026-12-14T03:00:00Z');

test('WEB-MEMBERSHIP-REJOIN-01 [N] the AA sees that a company asking to rejoin left while suspended', () => {
  const note = priorMembershipNote({
    ending: 'LEFT',
    joinedAt: '2026-03-01T00:00:00Z',
    endedAt: '2026-12-04T00:00:00Z',
    suspendedAt: '2026-11-14T00:00:00Z',
    suspensionReason: 'Chưa nộp phí quý 3',
  });
  expect(note?.tone).toBe('warning');
  expect(note?.text).toContain('tự rời hội');
  expect(note?.text).toContain('đang bị tạm ngưng');
  expect(note?.text).toContain('Chưa nộp phí quý 3');
  expect(priorMembershipNote(null)).toBeNull();
});

test('WEB-MEMBERSHIP-REJOIN-02 [N] terminating lists the running term with its days left and every prepaid term', () => {
  const lines = terminationImpact(
    [
      {
        packageName: 'Vàng',
        status: 'PAID',
        startsAt: '2026-06-01T00:00:00Z',
        endsAt: '2026-12-24T03:00:00Z',
      },
      {
        packageName: 'Vàng',
        status: 'PAID',
        startsAt: '2026-12-24T03:00:00Z',
        endsAt: '2027-06-24T03:00:00Z',
      },
      {
        packageName: 'Bạc',
        status: 'PAID',
        startsAt: '2026-01-01T00:00:00Z',
        endsAt: '2026-06-01T00:00:00Z',
      },
      {
        packageName: 'Đồng',
        status: 'PAID',
        startsAt: '2026-06-01T00:00:00Z',
        endsAt: '2027-06-01T00:00:00Z',
        replacedAt: '2026-06-01T00:00:00Z',
      },
      {
        packageName: 'Vàng',
        status: 'VOID',
        startsAt: '2027-06-24T03:00:00Z',
        endsAt: '2027-12-24T03:00:00Z',
      },
    ],
    now,
  );
  expect(lines).toHaveLength(2);
  expect(lines[0]).toContain('còn 10 ngày');
  expect(lines[1]).toContain('Kỳ đã trả trước Vàng');
});
