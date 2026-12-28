import { NOT_FOUND_MESSAGE } from '@/core/errors';
import { formatDate } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import type { StatusTone } from '@/shared/ui';

export type PromotionDiscountType = 'PERCENT' | 'AMOUNT';
export type PromotionState = 'SCHEDULED' | 'RUNNING' | 'FULL' | 'ENDED';

/** Company `MembershipPackagePromotion`: a time-boxed price reduction on one package. */
interface Promotion {
  promotionId: string;
  tenantId: string;
  packageId: string;
  name: string;
  discountType: PromotionDiscountType;
  discountValue: number;
  maxDiscountAmount: number | null;
  appliesToNewPurchase: boolean;
  appliesToRenewal: boolean;
  startsAt: string;
  endsAt: string;
  redemptionLimit: number | null;
  endedAt: string | null;
}
export interface PromotionView {
  promotion: Promotion;
  state: PromotionState;
  /** Purchases holding the promotion (unpaid or paid). */
  redemptions: number;
}
/** One page of promotions; `total` counts every promotion matching the filters. */
export interface PromotionPage {
  items: PromotionView[];
  page: number;
  pageSize: number;
  total: number;
}
/** CURRENT: running, used up or scheduled; ENDED: past its end or ended early. */
export type PromotionStatusFilter = 'CURRENT' | 'ENDED' | '';
/** Running promotion attached to a package listing; a discount is null when it does not apply to that purchase kind. */
export interface PackagePromotionOffer {
  promotionId: string;
  name: string;
  discountType: PromotionDiscountType;
  discountValue: number;
  maxDiscountAmount: number | null;
  endsAt: string;
  remainingRedemptions: number | null;
  newPurchaseDiscount: number | null;
  renewalDiscount: number | null;
}

export const PROMOTION_STATE: Record<PromotionState, { label: string; tone: StatusTone }> = {
  SCHEDULED: { label: 'Sắp diễn ra', tone: 'info' },
  RUNNING: { label: 'Đang áp dụng', tone: 'success' },
  FULL: { label: 'Đã hết lượt', tone: 'warning' },
  ENDED: { label: 'Đã kết thúc', tone: 'neutral' },
};

export const PROMOTION_ERRORS: Record<string, string> = {
  PROMOTION_PRICE_OUT_OF_RANGE:
    'Giá sau khuyến mãi phải là số nguyên từ 1.000 đến 50.000.000 đồng.',
  INVALID_PROMOTION_DISCOUNT:
    'Mức giảm không hợp lệ: theo % phải từ trên 0 đến dưới 100; theo số tiền phải lớn hơn 0.',
  PROMOTION_DISCOUNT_EXCEEDS_PRICE:
    'Mức giảm phải nhỏ hơn giá gói để doanh nghiệp vẫn còn khoản phải trả.',
  PROMOTION_PURCHASE_KIND_REQUIRED:
    'Vui lòng chọn ít nhất một trường hợp áp dụng: mua gói mới hoặc gia hạn.',
  INVALID_PROMOTION_LIMIT: 'Giới hạn lượt phải từ 1 trở lên, hoặc để trống nếu không giới hạn.',
  INVALID_PROMOTION_NAME: 'Vui lòng nhập tên khuyến mãi (tối đa 150 ký tự).',
  INVALID_PROMOTION_PERIOD: 'Ngày kết thúc phải sau ngày bắt đầu và sau hôm nay.',
  PROMOTION_PERIOD_OVERLAP:
    'Gói này đã có khuyến mãi khác trong khoảng thời gian đó. Mỗi gói chỉ chạy một khuyến mãi tại một thời điểm.',
  PROMOTION_TERMS_LOCKED:
    'Khuyến mãi đã bắt đầu nên không đổi được mức giảm và trường hợp áp dụng.',
  PROMOTION_LIMIT_BELOW_REDEMPTIONS: 'Giới hạn lượt không được nhỏ hơn số lượt đã dùng.',
  PROMOTION_ENDED: 'Khuyến mãi đã kết thúc.',
  PROMOTION_NOT_RUNNING: 'Khuyến mãi không còn đang áp dụng.',
  PROMOTION_ALREADY_STARTED: 'Khuyến mãi đã bắt đầu nên không xóa được; hãy kết thúc sớm.',
  PROMOTION_NOT_FOUND: NOT_FOUND_MESSAGE,
  PROMOTION_PACKAGE_IMMUTABLE: 'Không đổi được gói của khuyến mãi.',
  PACKAGE_NOT_ACTIVE: 'Gói đã ngừng bán nên không tạo khuyến mãi được.',
  PACKAGE_NOT_FOUND: NOT_FOUND_MESSAGE,
};

/** "Giảm 20% (tối đa 300.000 đ)" or "Giảm 150.000 đ". */
export function describeDiscount(
  type: PromotionDiscountType,
  value: number,
  cap?: number | null,
): string {
  return type === 'PERCENT'
    ? `Giảm ${formatMoney(value) ?? value}%${cap ? ` (tối đa ${formatMoney(cap)} đ)` : ''}`
    : `Giảm ${formatMoney(value) ?? value} đ`;
}

export function describePeriod(startsAt: string, endsAt: string): string {
  return `${formatDate(startsAt) ?? ''} – ${formatDate(endsAt) ?? ''}`;
}
