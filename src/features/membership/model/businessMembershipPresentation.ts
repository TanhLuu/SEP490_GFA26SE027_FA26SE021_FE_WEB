import type { StatusTone } from '@/shared/ui/StatusBadge';
/** One wording for the list, the member page and its history; the mobile app shows the owner the same names. */
export const membershipStatus: Record<string, string> = {
  PENDING_FEE: 'Chờ chọn gói và thanh toán',
  ACTIVE: 'Đang hoạt động',
  EXPIRED: 'Gói đã hết hạn',
  SUSPENDED: 'Tạm ngưng tư cách hội viên',
  CANCELLED: 'Đã rời hoặc chấm dứt',
};

export const applicationStatus: Record<string, { label: string; tone: StatusTone }> = {
  SUBMITTED: { label: 'Chờ duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã chấp nhận', tone: 'success' },
  REJECTED: { label: 'Đã từ chối', tone: 'danger' },
  WITHDRAWN: { label: 'Đã rút', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn xét duyệt', tone: 'neutral' },
};
