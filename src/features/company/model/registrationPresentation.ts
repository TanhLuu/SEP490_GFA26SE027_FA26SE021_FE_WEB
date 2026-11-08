export const registrationStatusLabels: Record<string, string> = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Đã gửi hồ sơ',
  UNDER_REVIEW: 'Đang xét duyệt',
  NEED_MORE_INFO: 'Yêu cầu bổ sung',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối hồ sơ',
};
export const registrationDate = (value: unknown) =>
  value
    ? new Date(String(value)).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    : 'Không có';

/** Card frame of each registration step. */
export const REGISTRATION_CARD =
  'rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-7';
