import { formatDateTime } from '@/shared/utils/formatDateTime';

export const registrationStatusLabels: Record<string, string> = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Đã gửi hồ sơ',
  UNDER_REVIEW: 'Đang xét duyệt',
  NEED_MORE_INFO: 'Yêu cầu bổ sung',
  APPROVED: 'Đã duyệt',
  CANCELLED: 'Đã hủy',
};
export const registrationDate = (value: unknown) =>
  formatDateTime(value ? String(value) : null) ?? 'Không có';

/** Card frame of each registration step. */
