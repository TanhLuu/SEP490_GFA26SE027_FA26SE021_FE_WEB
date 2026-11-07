import { beforeEach, expect, test } from 'vitest';
import type { MeasurementUnit } from '@/features/networking/model/contracts';
import {
  matchesUnit,
  rankUnits,
  recentUnitIds,
  rememberUnit,
} from '@/features/networking/model/unitSearch';

const unit = (code: string, name: string): MeasurementUnit => ({
  measurementUnitId: code,
  code,
  name,
  isActive: true,
  version: 0,
});
const cubic = unit('DVT-STD-M3', 'm³');
const kilogram = unit('DVT-STD-KG', 'kg');
const catalog = [
  unit('DVT-STD-M2', 'm²'),
  cubic,
  unit('DVT-STD-M', 'm'),
  unit('DVT-STD-MM', 'mm'),
  unit('DVT-STD-TAN', 'tấn'),
  kilogram,
];

beforeEach(() => localStorage.clear());

test('WEB-B2B-011 [N] typing m2, m3 or a word without accents finds the unit', () => {
  expect(rankUnits(catalog, 'm2').map((x) => x.name)).toEqual(['m²']);
  expect(rankUnits(catalog, 'M3').map((x) => x.name)).toEqual(['m³']);
  expect(rankUnits(catalog, 'tan').map((x) => x.name)).toEqual(['tấn']);
});

test('WEB-B2B-012 [N] everyday names find seeded units and exact names rank first', () => {
  expect(matchesUnit(cubic, 'khối')).toBe(true);
  expect(matchesUnit(kilogram, 'ký')).toBe(true);
  expect(rankUnits(catalog, 'm')[0]?.name).toBe('m');
});

test('WEB-B2B-013 [B] recent units keep the six latest choices, newest first, without repeats', () => {
  ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'b'].forEach(rememberUnit);
  expect(recentUnitIds()).toEqual(['b', 'g', 'f', 'e', 'd', 'c']);
});
