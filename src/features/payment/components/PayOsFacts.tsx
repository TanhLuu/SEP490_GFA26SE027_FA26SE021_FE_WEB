import { payOsStatus } from '../model/payOsStatus';
import { formatMoney } from '@/shared/utils/formatMoney';

import type { PayOsIntentFacts } from '../model/payOsContracts';
export type { PayOsIntentFacts } from '../model/payOsContracts';
const dateTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'Asia/Ho_Chi_Minh',
});
function time(value?: string | null) {
  return value && Number.isFinite(Date.parse(value))
    ? dateTime.format(new Date(value))
    : 'Chưa có dữ liệu';
}
/** Provider references are separate from the invoice number; timestamps use verified provider facts. */
export function PayOsFacts({
  intent,
  invoice,
}: {
  intent: PayOsIntentFacts;
  invoice?: {
    invoiceNumber?: string | null;
    issuedAt?: string | null;
    dueAt?: string | null;
  };
}) {
  const details = intent.providerDetails;
  if (!intent.providerReference && !invoice?.invoiceNumber) return null;
  const facts = [
    ...(intent.providerStatus
      ? [['Trạng thái tại PayOS', payOsStatus(intent.providerStatus).label]]
      : []),
    ...(intent.providerAmountPaid != null
      ? [['PayOS đã nhận', `${formatMoney(intent.providerAmountPaid)} đ`]]
      : []),
    ...(invoice?.invoiceNumber ? [['Mã hóa đơn', invoice.invoiceNumber]] : []),
    ...(intent.providerReference ? [['Mã đơn PayOS', intent.providerReference]] : []),
    ...(details?.paymentLinkId ? [['Mã link PayOS', details.paymentLinkId]] : []),
    ...(details?.description ? [['Nội dung chuyển tiền', details.description]] : []),
    ...(invoice?.issuedAt ? [['Lập hóa đơn', time(invoice.issuedAt)]] : []),
    ...(details?.createdAt ? [['Tạo link trên PayOS', time(details.createdAt)]] : []),
    ...(intent.expiresAt || invoice?.dueAt
      ? [['Hạn thanh toán', time(intent.expiresAt ?? invoice?.dueAt)]]
      : []),
    ...(details?.cancelledAt ? [['Hủy trên PayOS', time(details.cancelledAt)]] : []),
    ...(intent.providerSyncedAt ? [['Đồng bộ gần nhất', time(intent.providerSyncedAt)]] : []),
  ];
  return (
    <details className="rounded-lg border border-border bg-subtle p-4">
      <summary className="cursor-pointer font-medium">Thông tin đối chiếu PayOS</summary>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-fg-muted">{label}</dt>
            <dd className="break-all font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {details?.transactions?.length ? (
        <ul className="mt-4 space-y-2">
          {details.transactions.map((t) => (
            <li key={t.reference} className="border-t border-border pt-2 text-sm">
              <strong>{formatMoney(t.amount)} đ</strong> · {time(t.occurredAt)} · Mã ngân hàng{' '}
              {t.reference}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-3 text-caption text-fg-muted">Thời gian hiển thị theo giờ Việt Nam.</p>
    </details>
  );
}
