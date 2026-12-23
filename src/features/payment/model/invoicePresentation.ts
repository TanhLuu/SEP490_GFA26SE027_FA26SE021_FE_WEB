import { invoiceStatus } from '@/features/platform';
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

/** The association's statement that a collected event fee was paid back outside BizConnect. */
export interface ExternalRefund {
  refundedOn: string;
  note: string | null;
}

export function externalRefund(invoice: Row): ExternalRefund | null {
  const value = invoice.externalRefund;
  if (!value || typeof value !== 'object') return null;
  const refund = value as Record<string, unknown>;
  return typeof refund.refundedOn === 'string'
    ? { refundedOn: refund.refundedOn, note: typeof refund.note === 'string' ? refund.note : null }
    : null;
}

/** "Đã hoàn ngày 03/12/2026" (dates as the rest of the invoice pages show them). */
export function externalRefundLabel(
  refund: ExternalRefund,
  formatDate: (value: string) => string | null,
) {
  return `Đã hoàn ngoài hệ thống ngày ${formatDate(refund.refundedOn) ?? refund.refundedOn}`;
}

export function remainingAmount(invoice: Row) {
  if (text(invoice, 'status') !== 'ISSUED') return 0;
  return Math.max(0, Number(invoice.totalAmount ?? 0) - Number(invoice.paidAmount ?? 0));
}

/** Status as every invoice screen shows it: issued, still owed and past its due date reads "Quá hạn". */
export function invoiceBadge(
  invoice: { status?: unknown; totalAmount?: unknown; paidAmount?: unknown; dueAt?: unknown },
  now = Date.now(),
) {
  const overdue =
    invoice.status === 'ISSUED' &&
    Number(invoice.totalAmount ?? 0) > Number(invoice.paidAmount ?? 0) &&
    typeof invoice.dueAt === 'string' &&
    Date.parse(invoice.dueAt) < now;
  return overdue
    ? { label: 'Quá hạn', tone: 'danger' as const }
    : invoiceStatus(String(invoice.status ?? ''));
}

export const INVOICE_STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: 'ISSUED', label: 'Chờ thanh toán' },
  { value: 'OVERDUE', label: 'Quá hạn' },
  { value: 'PAID', label: 'Đã thanh toán' },
  { value: 'VOID', label: 'Đã hủy' },
];
