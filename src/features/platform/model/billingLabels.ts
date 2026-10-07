import type { StatusTone } from '@/shared/ui';
import type { InvoiceStatus, PaymentIntentStatus } from './billingContracts';

type Meta = { label: string; tone: StatusTone };

const INVOICE: Record<InvoiceStatus, Meta> = {
  DRAFT: { label: 'Nháp', tone: 'neutral' },
  ISSUED: { label: 'Chờ thanh toán', tone: 'warning' },
  PARTIALLY_PAID: { label: 'Thanh toán một phần', tone: 'warning' },
  PAID: { label: 'Đã thanh toán', tone: 'success' },
  OVERDUE: { label: 'Quá hạn', tone: 'danger' },
  VOID: { label: 'Đã hủy', tone: 'neutral' },
  REFUNDED: { label: 'Đã hoàn tiền', tone: 'neutral' },
};

const INTENT: Record<PaymentIntentStatus, Meta> = {
  CREATED: { label: 'Đã tạo', tone: 'info' },
  PENDING: { label: 'Đang chờ xác nhận', tone: 'warning' },
  SUCCEEDED: { label: 'Thành công', tone: 'success' },
  FAILED: { label: 'Thất bại', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
};

export function invoiceStatus(value: string): Meta {
  return (
    (INVOICE as Record<string, Meta | undefined>)[value] ?? {
      label: 'Không xác định',
      tone: 'neutral',
    }
  );
}

export function paymentIntentStatus(value: string): Meta {
  return (
    (INTENT as Record<string, Meta | undefined>)[value] ?? {
      label: 'Không xác định',
      tone: 'neutral',
    }
  );
}

/** Invoice can still take a payment launch. */
export function isPayable(status: string): boolean {
  return status === 'ISSUED' || status === 'PARTIALLY_PAID' || status === 'OVERDUE';
}

/** Intent ended without collecting money; a new attempt may be started. */
export function isFailedIntent(status: string): boolean {
  return status === 'FAILED' || status === 'CANCELLED' || status === 'EXPIRED';
}
