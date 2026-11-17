import { describe, expect, it } from 'vitest';
import { meetingHistoryLabel } from '@/features/networking/model/b2bModel';

const me = 'aaaaaaaa-0000-0000-0000-000000000001';
const partner = 'bbbbbbbb-0000-0000-0000-000000000002';

describe('meeting history', () => {
  it('reads a cancellation from the reader side', () => {
    expect(meetingHistoryLabel('CANCELLED', me, me)).toBe('Bạn đã hủy lịch hẹn');
    expect(meetingHistoryLabel('CANCELLED', partner, me)).toBe('Đối tác đã hủy lịch hẹn');
  });

  it('shows a former decline as the same single cancellation', () => {
    expect(meetingHistoryLabel('DECLINED', partner, partner)).toBe('Bạn đã hủy lịch hẹn');
    expect(meetingHistoryLabel('DECLINED', partner, me)).toBe('Đối tác đã hủy lịch hẹn');
  });
});
