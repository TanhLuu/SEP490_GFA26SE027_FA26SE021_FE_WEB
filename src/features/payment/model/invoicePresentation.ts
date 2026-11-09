import { text, type Row } from '@/shared/types/records';

export const SOURCE_FILTERS = [
  { value: '', label: 'Tất cả khoản thu' },
  { value: 'MEMBERSHIP_FEE', label: 'Phí gói hội viên' },
  { value: 'EVENT_FEE', label: 'Phí sự kiện' },
];

export function sourceLabel(value: string) {
  return value === 'PLATFORM_SUBSCRIPTION'
    ? 'Gói nền tảng'
    : (SOURCE_FILTERS.find((option) => option.value === value)?.label ?? 'Khoản thanh toán');
}

export function remainingAmount(invoice: Row) {
  if (text(invoice, 'status') !== 'ISSUED') return 0;
  return Math.max(0, Number(invoice.totalAmount ?? 0) - Number(invoice.paidAmount ?? 0));
}

export function transactionStatus(value: string) {
  const labels = {
    SUCCEEDED: { label: 'Thành công', tone: 'success' },
    PENDING: { label: 'Chờ xác nhận', tone: 'warning' },
    FAILED: { label: 'Thất bại', tone: 'danger' },
    REVERSED: { label: 'Đã đảo giao dịch', tone: 'neutral' },
  } as const;
  return (
    labels[value as keyof typeof labels] ?? { label: 'Không xác định', tone: 'neutral' as const }
  );
}

export const INVOICE_STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: 'ISSUED', label: 'Chưa thanh toán' },
  { value: 'OVERDUE', label: 'Quá hạn' },
  { value: 'PAID', label: 'Đã thanh toán' },
  { value: 'DRAFT', label: 'Bản nháp' },
  { value: 'VOID', label: 'Đã hủy' },
];
