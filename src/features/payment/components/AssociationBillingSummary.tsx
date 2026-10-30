import type { AppError } from '@/core/errors';
import { ErrorBlock, LoadingBlock, Panel } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';

export interface BillingOverview {
  invoiceCount: number;
  paidCount: number;
  overdueCount: number;
  collectedAmount: number;
  evaluatedAt: string;
  months: { year: number; month: number; amount: number }[];
}

export function AssociationBillingSummary({
  data,
  loading,
  error,
  onRetry,
}: {
  data?: BillingOverview;
  loading: boolean;
  error?: AppError;
  onRetry: () => void;
}) {
  if (!data)
    return error ? <ErrorBlock error={error} onRetry={onRetry} /> : <LoadingBlock rows={2} />;
  const max = Math.max(0, ...data.months.map((month) => month.amount));
  return (
    <section aria-label="Tổng quan thu phí" className="space-y-4" aria-busy={loading}>
      {error ? <ErrorBlock error={error} onRetry={onRetry} /> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Tổng hóa đơn', data.invoiceCount.toLocaleString('vi-VN')],
          ['Đã thanh toán', data.paidCount.toLocaleString('vi-VN')],
          ['Quá hạn', data.overdueCount.toLocaleString('vi-VN')],
          ['Doanh thu đã xác nhận', formatMoney(data.collectedAmount)],
        ].map(([label, value]) => (
          <Panel key={label}>
            <p className="text-caption text-fg-muted">{label}</p>
            <p className="mt-2 break-words text-h3 font-semibold text-fg">{value}</p>
          </Panel>
        ))}
      </div>
      <Panel
        title="Thu phí theo tháng"
        description="Tổng tiền từ hóa đơn đã thanh toán trong 6 tháng gần nhất, theo giờ Việt Nam."
      >
        <figure aria-label="Thu phí theo tháng">
          <div className="grid grid-cols-6 gap-3">
            {data.months.map((month) => (
              <div key={`${month.year}-${month.month}`} className="min-w-0 text-center">
                <p className="mb-2 break-words text-caption text-fg-muted">
                  {formatMoney(month.amount)}
                </p>
                <div className="flex h-40 items-end justify-center border-b border-border bg-subtle/30">
                  <div
                    aria-hidden
                    className="w-10 rounded-t bg-primary"
                    style={{ height: `${max > 0 ? (month.amount * 100) / max : 0}%` }}
                  />
                </div>
                <p className="mt-2 text-caption text-fg-secondary">
                  T{month.month}/{month.year}
                </p>
              </div>
            ))}
          </div>
          {max === 0 ? (
            <figcaption className="mt-3 text-caption text-fg-muted">
              Chưa có khoản thu được xác nhận trong giai đoạn này.
            </figcaption>
          ) : null}
        </figure>
      </Panel>
      <p className="text-caption text-fg-muted">
        Tổng quan tính trên toàn bộ hóa đơn thu phí, độc lập bộ lọc danh sách. Cập nhật{' '}
        {formatDateTime(data.evaluatedAt)}.
      </p>
    </section>
  );
}
