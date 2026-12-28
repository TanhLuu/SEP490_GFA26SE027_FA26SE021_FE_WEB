import type { NoticeAudienceType, NoticePriority, NoticeWriteRequest } from './contracts';

/** Limits mirrored from AssociationNoticeRules; the Backend stays the authority. */
export const NOTICE_LIMITS = {
  title: 150,
  body: 2000,
  packages: 50,
  expiringDays: 90,
  reminders: 3,
} as const;

export interface NoticeDraft {
  title: string;
  body: string;
  priority: NoticePriority;
  audienceType: NoticeAudienceType;
  packageIds: string[];
  expiringWithinDays: string;
}

export type NoticeDraftErrors = Partial<Record<'title' | 'body' | 'audience', string>>;

export const emptyNoticeDraft = (): NoticeDraft => ({
  title: '',
  body: '',
  priority: 'NORMAL',
  audienceType: 'ALL_MEMBERS',
  packageIds: [],
  expiringWithinDays: '30',
});

function days(value: string): number | null {
  const parsed = Number(value.trim());
  return Number.isInteger(parsed) ? parsed : null;
}

export function validateNoticeDraft(draft: NoticeDraft): NoticeDraftErrors {
  const errors: NoticeDraftErrors = {};
  const title = draft.title.trim();
  const body = draft.body.trim();
  if (!title) errors.title = 'Vui lòng nhập tiêu đề thông báo.';
  else if (title.length > NOTICE_LIMITS.title)
    errors.title = `Tiêu đề tối đa ${NOTICE_LIMITS.title} ký tự.`;
  if (!body) errors.body = 'Vui lòng nhập nội dung thông báo.';
  else if (body.length > NOTICE_LIMITS.body)
    errors.body = `Nội dung tối đa ${NOTICE_LIMITS.body} ký tự.`;
  if (draft.audienceType === 'MEMBERSHIP_PACKAGE') {
    if (draft.packageIds.length === 0) errors.audience = 'Vui lòng chọn ít nhất một gói hội viên.';
    else if (draft.packageIds.length > NOTICE_LIMITS.packages)
      errors.audience = `Chọn tối đa ${NOTICE_LIMITS.packages} gói hội viên.`;
  }
  if (draft.audienceType === 'EXPIRING_MEMBERS') {
    const value = days(draft.expiringWithinDays);
    if (value === null || value < 1 || value > NOTICE_LIMITS.expiringDays)
      errors.audience = `Số ngày từ 1 đến ${NOTICE_LIMITS.expiringDays}.`;
  }
  return errors;
}

/** Only the fields of the chosen audience are sent; the Backend rejects mixed audiences. */
export function noticeRequest(draft: NoticeDraft): NoticeWriteRequest {
  const request: NoticeWriteRequest = {
    title: draft.title.trim(),
    body: draft.body.trim(),
    priority: draft.priority,
    audienceType: draft.audienceType,
  };
  if (draft.audienceType === 'MEMBERSHIP_PACKAGE') request.packageIds = [...draft.packageIds];
  if (draft.audienceType === 'EXPIRING_MEMBERS')
    request.expiringWithinDays = days(draft.expiringWithinDays) ?? undefined;
  return request;
}

export const REMINDER_BLOCKS: Record<string, string> = {
  NOTICE_NOT_SENT: 'Không thể nhắc lại: thông báo đang được gửi.',
  NOTICE_NOTHING_TO_REMIND: 'Không thể nhắc lại: mọi người nhận đã đọc.',
  NOTICE_REMINDER_LIMIT: `Không thể nhắc lại: đã nhắc đủ ${NOTICE_LIMITS.reminders} lần.`,
  NOTICE_REMINDER_TOO_SOON: 'Không thể nhắc lại: mỗi lần nhắc phải cách nhau ít nhất 24 giờ.',
};

/** Why the "remind unread" button is unavailable, in words; null when it is allowed. */
export function reminderBlockReason(code: string | null): string | null {
  if (!code) return null;
  return REMINDER_BLOCKS[code] ?? 'Hiện chưa thể nhắc lại.';
}
