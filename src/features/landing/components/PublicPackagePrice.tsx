import { describeDiscount } from '@/features/membership/model/promotionContracts';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { PublicPackage } from '../api/portalApi';

const CYCLE: Record<string, string> = { MONTHLY: 'tháng', YEARLY: 'năm' };

/** Landing advertises the new-purchase price; renewal-only reductions are explicitly separate. */
export function PublicPackagePrice({ pkg }: { pkg: PublicPackage }) {
  if (pkg.price === null) return null;
  const price = pkg.price;
  const promotion = pkg.promotion;
  const valid = (amount: number | null | undefined) =>
    typeof amount === 'number' && amount > 0 && amount < price ? amount : 0;
  const newDiscount = valid(promotion?.newPurchaseDiscount);
  const renewalDiscount = valid(promotion?.renewalDiscount);
  const hasPromotion = !!promotion && (newDiscount > 0 || renewalDiscount > 0);
  return (
    <div className="space-y-2">
      {newDiscount > 0 ? (
        <p className="text-caption text-fg-muted">
          Giá gốc: <s>{formatMoney(price)} đ</s>
        </p>
      ) : null}
      <p className="text-h2 font-bold tracking-tight text-fg">
        {formatMoney(price - newDiscount)} đ
        {pkg.billingCycle ? (
          <span className="text-body font-normal text-fg-muted">
            {' '}
            / {CYCLE[pkg.billingCycle] ?? pkg.billingCycle}
          </span>
        ) : null}
      </p>
      {hasPromotion ? (
        <div className="space-y-1 rounded-xl border border-success/40 bg-success/5 p-3">
          <p className="flex items-center gap-1.5 text-body font-semibold text-fg">
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
            {promotion.name}
          </p>
          <p className="text-caption text-fg-secondary">
            {describeDiscount(
              promotion.discountType,
              promotion.discountValue,
              promotion.maxDiscountAmount,
            )}
            {' · '}
            {newDiscount > 0 && renewalDiscount > 0
              ? 'Áp dụng mua mới và gia hạn'
              : newDiscount > 0
                ? 'Chỉ áp dụng mua mới'
                : 'Chỉ áp dụng gia hạn'}
          </p>
          {renewalDiscount > 0 && newDiscount === 0 ? (
            <p className="text-body text-fg">
              Giá gia hạn: <strong>{formatMoney(price - renewalDiscount)} đ</strong>
            </p>
          ) : null}
          <p className="text-caption text-fg-muted">
            Kết thúc lúc {formatDateTime(promotion.endsAt)}
            {promotion.remainingRedemptions !== null
              ? ` · Còn ${promotion.remainingRedemptions} lượt`
              : ''}
          </p>
        </div>
      ) : null}
    </div>
  );
}
