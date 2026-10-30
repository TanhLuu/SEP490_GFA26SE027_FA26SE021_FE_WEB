import type { BusinessNeedTrade, BusinessNeedView } from './contracts';
import { fromLocalInput, toLocalInput } from '@/features/community/model/dateTime';
export interface TradeDraft {
  priceBasis: BusinessNeedTrade['priceBasis'];
  price: string;
  quantity: string;
  unitId: string;
  unitName: string;
  location: string;
  requiredFrom: string;
  requiredUntil: string;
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
  };
}
export function parseTrade(d: TradeDraft): {
  value: BusinessNeedTrade;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  function positive(key: 'price' | 'quantity', precision: number, max: number) {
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
  if ((quantity !== null || (price !== null && d.priceBasis === 'PER_UNIT')) && !d.unitId)
    errors.unitId = 'Chọn đơn vị tính từ danh mục.';
  if (d.location.trim().length > 300) errors.location = 'Tối đa 300 ký tự.';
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
    },
    errors,
  };
}
