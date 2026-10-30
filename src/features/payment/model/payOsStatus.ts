import type { StatusTone } from '@/shared/ui';

const STATES: Record<string, { label: string; tone: StatusTone }> = {
  PAID: { label: 'Đã nhận đủ tiền', tone: 'success' },
  PENDING: { label: 'Chờ thanh toán', tone: 'warning' },
  PROCESSING: { label: 'Đang xử lý', tone: 'info' },
  UNDERPAID: { label: 'Nhận chưa đủ tiền', tone: 'warning' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  EXPIRED: { label: 'Đã hết hạn', tone: 'neutral' },
};
export function payOsStatus(value: string) {
  return STATES[value] ?? { label: 'Chưa xác định', tone: 'warning' as const };
}
