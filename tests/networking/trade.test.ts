import { expect, test } from 'vitest';
import { parseTrade, tradeDraft } from '@/features/networking/model/tradeDetails';
test('WEB-B2B-004 [N] trade with no optional price or quantity sends null values', () => {
  const result = parseTrade(tradeDraft(null));
  expect(result.errors).toEqual({});
  expect(result.value).toMatchObject({ price: null, quantity: null, unitId: null });
});
test('WEB-B2B-005 [A] price per unit requires selecting a catalog unit', () => {
  const result = parseTrade({ ...tradeDraft(null), priceBasis: 'PER_UNIT', price: '1000' });
  expect(result.errors.unitId).toBeTruthy();
});
test('WEB-B2B-006 [B] excessive price precision is rejected instead of silently rounded', () => {
  expect(parseTrade({ ...tradeDraft(null), price: '1.001' }).errors.price).toBeTruthy();
  expect(parseTrade({ ...tradeDraft(null), price: '1.01' }).errors.price).toBeUndefined();
});
