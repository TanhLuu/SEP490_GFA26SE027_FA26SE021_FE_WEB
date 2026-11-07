import type { BusinessNeedTrade, BusinessNeedView } from './contracts';
import { fromLocalInput, toLocalInput } from '@/features/community/model/dateTime';
export interface TradeDraft {
  priceBasis: BusinessNeedTrade['priceBasis'];
  price: string;
  quantity: string;
  unitId: string;
  unitName: string;
  /** True when the chosen unit converts by itself (tấn, kg…); undefined when not known yet. */
  unitIsStandard?: boolean;
  location: string;
  requiredFrom: string;
  requiredUntil: string;
  specification: string;
  minOrderQuantity: string;
  packContentQuantity: string;
  packContentUnitId: string;
  packContentUnitName: string;
}
export function tradeDraft(need: BusinessNeedView | null): TradeDraft {
  const t = need?.trade;
  return {
    priceBasis: t?.priceBasis ?? 'TOTAL',
    price: t?.price?.toString() ?? '',
    quantity: t?.quantity?.toString() ?? '',
    unitId: t?.unitId ?? '',
    unitName: need?.unitName ?? '',
    location: t?.location ?? '',
    requiredFrom: toLocalInput(t?.requiredFrom),
    requiredUntil: toLocalInput(t?.requiredUntil),
    specification: t?.specification ?? '',
    minOrderQuantity: t?.minOrderQuantity?.toString() ?? '',
    packContentQuantity: t?.packContentQuantity?.toString() ?? '',
    packContentUnitId: t?.packContentUnitId ?? '',
    packContentUnitName: need?.packContentUnitName ?? '',
  };
}
/** Client-side checks mirror the Backend rules; the Backend still decides. */
export function parseTrade(
  d: TradeDraft,
  buying = false,
): {
  value: BusinessNeedTrade;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  function positive(
    key: 'price' | 'quantity' | 'minOrderQuantity' | 'packContentQuantity',
    precision: number,
    max: number,
  ) {
    const raw = d[key].trim();
    if (!raw) {
      return null;
    }
    const amount = Number(raw);
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > max ||
      Number(amount.toFixed(precision)) !== amount
    )
      errors[key] = `Nhập số dương, tối đa ${precision} số thập phân.`;
    return amount;
  }
  const price = positive('price', 2, 999999999999999);
  const quantity = positive('quantity', 3, 999999999999);
  const minOrderQuantity = buying ? null : positive('minOrderQuantity', 3, 999999999999);
  const packContentQuantity = positive('packContentQuantity', 3, 999999999999);
  if ((quantity !== null || (price !== null && d.priceBasis === 'PER_UNIT')) && !d.unitId)
    errors.unitId = 'Chọn đơn vị tính từ danh mục.';
  if (d.location.trim().length > 300) errors.location = 'Tối đa 300 ký tự.';
  if (d.specification.trim().length > 300) errors.specification = 'Tối đa 300 ký tự.';
  if (minOrderQuantity !== null && !errors.minOrderQuantity) {
    if (quantity === null) errors.minOrderQuantity = 'Nhập số lượng có thể cung cấp trước.';
    else if (minOrderQuantity > quantity)
      errors.minOrderQuantity = 'Đơn tối thiểu không được lớn hơn số lượng có thể cung cấp.';
  }
  const packaging = packContentQuantity !== null || !!d.packContentUnitId;
  if (packaging) {
    if (!d.unitId) errors.packContentQuantity = 'Chọn đơn vị tính của bài trước.';
    else if (packContentQuantity === null && !errors.packContentQuantity)
      errors.packContentQuantity = 'Nhập số lượng trong một đơn vị đóng gói.';
    else if (!d.packContentUnitId) errors.packContentUnitId = 'Chọn đơn vị bên trong.';
    else if (d.packContentUnitId === d.unitId)
      errors.packContentUnitId = 'Đơn vị bên trong phải khác đơn vị của bài.';
  }
  const requiredFrom = fromLocalInput(d.requiredFrom),
    requiredUntil = fromLocalInput(d.requiredUntil);
  if (d.requiredFrom && !requiredFrom) errors.requiredFrom = 'Thời gian không hợp lệ.';
  if (d.requiredUntil && !requiredUntil) errors.requiredUntil = 'Thời gian không hợp lệ.';
  if (requiredFrom && requiredUntil && Date.parse(requiredFrom) > Date.parse(requiredUntil))
    errors.requiredUntil = 'Ngày kết thúc phải từ ngày bắt đầu trở đi.';
  return {
    value: {
      priceBasis: price === null ? 'TOTAL' : d.priceBasis,
      price,
      quantity,
      unitId: d.unitId || null,
      location: d.location.trim() || null,
      requiredFrom,
      requiredUntil,
      specification: d.specification.trim() || null,
      minOrderQuantity,
      packContentQuantity: packaging ? packContentQuantity : null,
      packContentUnitId: packaging ? d.packContentUnitId || null : null,
    },
    errors,
  };
}
