import type { Row } from '@/shared/types/records';
import type { PackagePromotionOffer } from './promotionContracts';

export function packagePayableAmount(pkg: Row, renewal: boolean): number {
  const promo = pkg.promotion as PackagePromotionOffer | null | undefined;
  return (
    Number(pkg.price) - Number((renewal ? promo?.renewalDiscount : promo?.newPurchaseDiscount) ?? 0)
  );
}
