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
        <p className="text-caption text-fg-secondary">
          Giá gốc: <s>{formatMoney(price)} đ</s>
        </p>
      ) : null}
      <p className="text-h2 font-bold text-primary">
        {formatMoney(price - newDiscount)} đ
        {pkg.billingCycle ? (
          <span className="text-body font-normal text-fg-secondary">
            {' '}
            / {CYCLE[pkg.billingCycle] ?? pkg.billingCycle}
          </span>
        ) : null}
      </p>
      {hasPromotion ? (
        <div className="space-y-1 rounded-md border border-success p-3">
          <p className="text-body font-semibold text-fg">{promotion.name}</p>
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
            <p className="text-body">
              Giá gia hạn: <strong>{formatMoney(price - renewalDiscount)} đ</strong>
            </p>
          ) : null}
          <p className="text-caption text-fg-secondary">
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
