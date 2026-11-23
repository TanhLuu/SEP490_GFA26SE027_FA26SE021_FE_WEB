import { text, type Row } from '@/shared/types/records';
import { formatMoney } from '@/shared/utils/formatMoney';

/** Invoice snapshots remain authoritative even after a promotion is edited or stops running. */
export function InvoicePromotionSummary({ invoice }: { invoice: Row }) {
  const discount = Number(invoice.discountAmount ?? 0);
  if (!(discount > 0))
    return <p className="text-caption text-fg-muted">Đơn này không áp dụng ưu đãi.</p>;
  const total = Number(invoice.totalAmount);
  const subtotal = Number(invoice.subtotal ?? total + discount);
  return (
    <section
      aria-label="Ưu đãi áp dụng"
      className="space-y-3 rounded-lg border border-border bg-subtle p-4"
    >
      <div>
        <h2 className="font-semibold text-fg">Ưu đãi áp dụng</h2>
        <p className="mt-1 text-body text-fg-secondary">
          {text(invoice, 'discountDescription') || 'Ưu đãi đã ghi nhận trên hóa đơn'}
        </p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-3">
        <div>
          <dt className="text-caption text-fg-muted">Giá trước ưu đãi</dt>
          <dd className="font-medium">{formatMoney(subtotal)} đ</dd>
        </div>
        <div>
          <dt className="text-caption text-fg-muted">Số tiền được giảm</dt>
          <dd className="font-semibold text-success">−{formatMoney(discount)} đ</dd>
        </div>
        <div>
          <dt className="text-caption text-fg-muted">Giá sau ưu đãi</dt>
          <dd className="font-semibold">{formatMoney(total)} đ</dd>
        </div>
      </dl>
    </section>
  );
}
