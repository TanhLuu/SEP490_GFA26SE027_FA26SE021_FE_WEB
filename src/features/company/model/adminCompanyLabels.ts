import { type StatusTone } from '@/shared/ui';

export const statuses: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  SUSPENDED: 'Tạm ngưng',
  DEACTIVATED: 'Đã vô hiệu hóa',
  PENDING_FEE: 'Chờ thanh toán',
  EXPIRED: 'Hết hạn',
  LEFT: 'Đã rời hiệp hội',
};

export const statusTones: Record<string, StatusTone> = {
  ACTIVE: 'success',
  SUSPENDED: 'warning',
  DEACTIVATED: 'danger',
  PENDING_FEE: 'info',
  EXPIRED: 'neutral',
  LEFT: 'neutral',
};

export const accountStatuses: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  SUSPENDED: 'Đang bị khóa',
  DEACTIVATED: 'Đã vô hiệu hóa',
  PENDING_VERIFICATION: 'Chưa xác minh email',
};

export const statusErrors: Record<string, string> = {
  CONCURRENCY_CONFLICT: 'Doanh nghiệp vừa được cập nhật. Tải lại trang rồi thử lại.',
  INVALID_COMPANY_TRANSITION: 'Trạng thái doanh nghiệp đã thay đổi. Tải lại trang rồi thử lại.',
  COMPANY_STATUS_REASON_REQUIRED: 'Cần nhập lý do (tối đa 500 ký tự).',
  BILLING_UNAVAILABLE:
    'Chưa kiểm tra được hóa đơn đã thanh toán. Doanh nghiệp chưa được khôi phục, vui lòng thử lại.',
};

export const date = (value: unknown) =>
  value ? new Date(String(value)).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
