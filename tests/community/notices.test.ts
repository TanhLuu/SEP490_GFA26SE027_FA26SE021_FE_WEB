import { expect, test } from 'vitest';
import { readRate } from '@/features/community/model/labels';
import {
  emptyNoticeDraft,
  noticeRequest,
  reminderBlockReason,
  validateNoticeDraft,
} from '@/features/community/model/noticeForm';

const draft = { ...emptyNoticeDraft(), title: ' Dời đại hội ', body: ' Đại hội dời sang 15/11. ' };

test('WEB-COMMUNITY-005 [N] a notice to all members sends trimmed text and no audience details', () => {
  expect(validateNoticeDraft(draft)).toEqual({});
  expect(noticeRequest({ ...draft, packageIds: ['p-1'] })).toEqual({
    title: 'Dời đại hội',
    body: 'Đại hội dời sang 15/11.',
    priority: 'NORMAL',
    audienceType: 'ALL_MEMBERS',
  });
});
test('WEB-COMMUNITY-006 [A] package audience needs a package; expiring audience needs 1–90 days', () => {
  expect(validateNoticeDraft({ ...draft, audienceType: 'MEMBERSHIP_PACKAGE' }).audience).toBe(
    'Vui lòng chọn ít nhất một gói hội viên.',
  );
  for (const days of ['0', '91', '2.5', ''])
    expect(
      validateNoticeDraft({ ...draft, audienceType: 'EXPIRING_MEMBERS', expiringWithinDays: days })
        .audience,
    ).toBeDefined();
  expect(
    noticeRequest({ ...draft, audienceType: 'EXPIRING_MEMBERS', expiringWithinDays: '90' }),
  ).toMatchObject({ audienceType: 'EXPIRING_MEMBERS', expiringWithinDays: 90 });
});
test('WEB-COMMUNITY-007 [B] blank or too long text is rejected before sending', () => {
  const errors = validateNoticeDraft({ ...draft, title: '   ', body: 'x'.repeat(2001) });
  expect(errors.title).toBe('Vui lòng nhập tiêu đề thông báo.');
  expect(errors.body).toBe('Nội dung tối đa 2000 ký tự.');
});
test('WEB-COMMUNITY-008 [N] read rate and reminder blocks are shown in words', () => {
  expect(readRate(2, 3)).toBe('2 / 3 (67%)');
  expect(readRate(0, 0)).toBe('—');
  expect(reminderBlockReason(null)).toBeNull();
  expect(reminderBlockReason('NOTICE_REMINDER_LIMIT')).toBe(
    'Không thể nhắc lại: đã nhắc đủ 3 lần.',
  );
});
