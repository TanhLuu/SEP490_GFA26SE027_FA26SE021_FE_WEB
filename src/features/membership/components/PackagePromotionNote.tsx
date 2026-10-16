import type { Row } from '@/shared/types/records';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { describeDiscount, type PackagePromotionOffer } from '../model/promotionContracts';

/** Running promotion of a package listing: reduced price for this purchase kind, deadline and remaining uses. */
export function PackagePromotionNote({ pkg, renewal }: { pkg: Row; renewal?: boolean }) {
  const promo = pkg.promotion as PackagePromotionOffer | null | undefined;
  if (!promo) return null;
  const price = Number(pkg.price);
  const discount =
    renewal === undefined ? null : renewal ? promo.renewalDiscount : promo.newPurchaseDiscount;
  return (
    <div className="mt-3 rounded-lg border border-success bg-surface px-4 py-3">
      <p className="font-semibold text-fg">
        {promo.name} ·{' '}
        {describeDiscount(promo.discountType, promo.discountValue, promo.maxDiscountAmount)}
      </p>
      {renewal === undefined ? null : discount ? (
        <p className="text-body">
          <span className="text-fg-muted line-through">{formatMoney(price)} đ</span>{' '}
          <strong className="text-fg">{formatMoney(price - discount)} đ</strong>{' '}
          {renewal ? 'khi gia hạn' : 'khi mua gói'}
        </p>
      ) : (
        <p className="text-body text-fg-secondary">
          Khuyến mãi chỉ áp dụng khi {renewal ? 'mua gói mới' : 'gia hạn'}.
        </p>
      )}
      <p className="text-caption text-fg-secondary">
        Đến hết {formatDate(promo.endsAt)}
        {promo.remainingRedemptions !== null ? ` · còn ${promo.remainingRedemptions} lượt` : ''}
        {renewal === undefined
          ? ` · ${[promo.newPurchaseDiscount ? 'mua mới' : null, promo.renewalDiscount ? 'gia hạn' : null].filter(Boolean).join(', ')}`
          : ''}
      </p>
    </div>
  );
}

/** Promotion frozen on a purchase: what was taken off and what is left to pay. */
export function PurchaseDiscountNote({ term, price }: { term: Row; price: number }) {
  const discount = Number(term.discountAmount ?? 0);
  if (!(discount > 0)) return null;
  return (
    <p className="mt-2 text-body">
      Khuyến mãi {String(term.promotionName ?? '')}: −{formatMoney(discount)} đ · Phải trả{' '}
      <strong>{formatMoney(price - discount)} đ</strong>
    </p>
  );
}
