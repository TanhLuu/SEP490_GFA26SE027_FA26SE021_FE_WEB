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
    <div className="space-y-1.5">
      {newDiscount > 0 ? (
        <p className="text-caption text-slate-400">
          Mức phí niêm yết: <s className="line-through">{formatMoney(price)} đ</s>
        </p>
      ) : null}
      <div className="flex items-baseline gap-1.5">
        <span className="text-h2 font-bold tracking-tight text-slate-900">
          {formatMoney(price - newDiscount)} đ
        </span>
        {pkg.billingCycle ? (
          <span className="text-body font-normal text-slate-500">
            /{CYCLE[pkg.billingCycle] ?? pkg.billingCycle}
          </span>
        ) : null}
      </div>
      {hasPromotion ? (
        <div className="mt-2 space-y-1 rounded-md border border-amber-200/90 bg-amber-50/70 p-2.5 text-caption">
          <div className="flex items-center gap-1.5 font-semibold text-amber-900">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
            {promotion.name}
          </div>
          <p className="text-amber-800">
            {describeDiscount(
              promotion.discountType,
              promotion.discountValue,
              promotion.maxDiscountAmount,
            )}
            {' · '}
            {newDiscount > 0 && renewalDiscount > 0
              ? 'Áp dụng kết nạp mới & gia hạn niên liễm'
              : newDiscount > 0
                ? 'Áp dụng cho kỳ đầu kết nạp'
                : 'Chỉ áp dụng gia hạn niên liễm'}
          </p>
          <p className="text-amber-700/80">
            Hiệu lực đến {formatDateTime(promotion.endsAt)}
            {promotion.remainingRedemptions !== null
              ? ` · Còn ${promotion.remainingRedemptions} suất ưu đãi`
              : ''}
          </p>
        </div>
      ) : null}
    </div>
  );
}

