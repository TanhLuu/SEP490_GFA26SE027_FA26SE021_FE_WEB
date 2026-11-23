import { createWebStore } from '@/core/storage';
import type { MeasurementUnit } from './contracts';

/**
 * Lower case without Vietnamese diacritics ("tan" finds "tấn", "dong" finds "đồng"). NFKD also
 * turns superscripts into digits, so "m2" finds "m²" and "m3" finds "m³".
 */
export const foldUnitText = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

/**
 * Everyday names of the units seeded by the Backend migration, keyed by their stable code
 * (DVT-STD-…). Units created by the Super Admin are found by their own name only.
 */
const ALIASES: Record<string, string[]> = {
  'DVT-STD-KG': ['ký', 'kí', 'kilogram', 'ki lô'],
  'DVT-STD-G': ['gam', 'gram'],
  'DVT-STD-TAN': ['ton'],
  'DVT-STD-L': ['lit', 'liter'],
  'DVT-STD-ML': ['mililit'],
  'DVT-STD-M3': ['khối', 'mét khối'],
  'DVT-STD-M': ['mét', 'mét dài', 'md'],
  'DVT-STD-M2': ['mét vuông'],
  'DVT-STD-HA': ['hecta', 'héc ta'],
  'DVT-STD-KWH': ['số điện', 'điện'],
  'DVT-STD-C20': ['cont 20', 'container 20'],
  'DVT-STD-C40': ['cont 40', 'container 40'],
  'DVT-STD-BBL': ['barrel'],
  'DVT-STD-LB': ['pound'],
  'DVT-STD-TA12': ['12 cái'],
};

/** True when the search term matches the unit's name or one of its everyday names. */
export function matchesUnit(unit: MeasurementUnit, term: string) {
  const query = foldUnitText(term);
  if (!query) return true;
  return [unit.name, ...(ALIASES[unit.code] ?? [])].some((name) =>
    foldUnitText(name).includes(query),
  );
}

/** Best matches first: exact name, then names starting with the term, then the rest. */
export function rankUnits(units: MeasurementUnit[], term: string) {
  const query = foldUnitText(term);
  if (!query) return units;
  const score = (unit: MeasurementUnit) => {
    const name = foldUnitText(unit.name);
    return name === query ? 0 : name.startsWith(query) ? 1 : 2;
  };
  return units
    .filter((unit) => matchesUnit(unit, term))
    .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name, 'vi'));
}

const RECENT_KEY = 'bizconnect.networking.recentUnits';
const RECENT_LIMIT = 6;
const recentStore = createWebStore(() => window.localStorage);

/** Units this browser chose recently (ids only); empty when storage is unavailable. */
export function recentUnitIds(): string[] {
  try {
    const value: unknown = JSON.parse(recentStore.get(RECENT_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberUnit(id: string) {
  // A private window or blocked storage only loses the shortcut list.
  const next = [id, ...recentUnitIds().filter((x) => x !== id)].slice(0, RECENT_LIMIT);
  recentStore.set(RECENT_KEY, JSON.stringify(next));
}
