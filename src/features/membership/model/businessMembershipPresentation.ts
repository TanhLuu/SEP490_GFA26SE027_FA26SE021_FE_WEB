import type { StatusTone } from '@/shared/ui/StatusBadge';
export const membershipStatus: Record<string, string> = {
  PENDING_FEE: 'Chờ chọn gói và thanh toán',
  ACTIVE: 'Đang hoạt động',
  EXPIRED: 'Gói đã hết hạn',
  SUSPENDED: 'Tạm ngưng tư cách hội viên',
  CANCELLED: 'Đã rời hoặc chấm dứt',
};

export const applicationStatus: Record<string, { label: string; tone: StatusTone }> = {
  SUBMITTED: { label: 'Chờ hiệp hội duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã được chấp nhận', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
  WITHDRAWN: { label: 'Đã rút', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn xét duyệt', tone: 'neutral' },
};
