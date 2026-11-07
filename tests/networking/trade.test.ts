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
test('WEB-B2B-007 [N] sell post keeps specification, minimum order and packaging', () => {
  const result = parseTrade(
    {
      ...tradeDraft(null),
      quantity: '1000',
      unitId: 'thung',
      specification: '  Ly giấy 12oz  ',
      minOrderQuantity: '100',
      packContentQuantity: '50',
      packContentUnitId: 'cai',
    },
    false,
  );
  expect(result.errors).toEqual({});
  expect(result.value).toMatchObject({
    specification: 'Ly giấy 12oz',
    minOrderQuantity: 100,
    packContentQuantity: 50,
    packContentUnitId: 'cai',
  });
});
test('WEB-B2B-008 [A] minimum order above the offered quantity is rejected', () => {
  const draft = { ...tradeDraft(null), quantity: '100', unitId: 'thung', minOrderQuantity: '101' };
  expect(parseTrade(draft, false).errors.minOrderQuantity).toBeTruthy();
});
test('WEB-B2B-009 [B] a buy post never sends a minimum order', () => {
  const draft = { ...tradeDraft(null), quantity: '100', unitId: 'thung', minOrderQuantity: '10' };
  expect(parseTrade(draft, true).value.minOrderQuantity).toBeNull();
});
test('WEB-B2B-010 [A] packaging needs its inner unit, different from the post unit', () => {
  const base = { ...tradeDraft(null), quantity: '10', unitId: 'thung', packContentQuantity: '50' };
  expect(parseTrade(base).errors.packContentUnitId).toBeTruthy();
  expect(parseTrade({ ...base, packContentUnitId: 'thung' }).errors.packContentUnitId).toBeTruthy();
});
