import type { StatusTone } from '@/shared/ui';
import type { InvoiceStatus, PaymentIntentStatus } from './billingContracts';

type Meta = { label: string; tone: StatusTone };

const INVOICE: Record<InvoiceStatus, Meta> = {
  DRAFT: { label: 'Nháp', tone: 'neutral' },
  ISSUED: { label: 'Chờ thanh toán', tone: 'warning' },
  PARTIALLY_PAID: { label: 'Thanh toán một phần', tone: 'warning' },
  PAID: { label: 'Đã thanh toán', tone: 'success' },
  VOID: { label: 'Đã hủy', tone: 'neutral' },
};

const INTENT: Record<PaymentIntentStatus, Meta> = {
  CREATED: { label: 'Đã tạo', tone: 'info' },
  PENDING: { label: 'Đang chờ xác nhận', tone: 'warning' },
  SUCCEEDED: { label: 'Thành công', tone: 'success' },
  FAILED: { label: 'Thất bại', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  EXPIRED: { label: 'Phiên đã hết hạn', tone: 'neutral' },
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
  return status === 'ISSUED' || status === 'PARTIALLY_PAID';
}

/** Intent ended without collecting money; a new attempt may be started. */
export function isFailedIntent(status: string): boolean {
  return status === 'FAILED' || status === 'CANCELLED' || status === 'EXPIRED';
}

/** Canonical invoice states shared by AA and SA filters. */
export const invoiceStatusOptions = (
  ['ISSUED', 'PAID', 'PARTIALLY_PAID', 'VOID', 'DRAFT'] as const
).map((value) => ({ value, label: INVOICE[value].label }));
