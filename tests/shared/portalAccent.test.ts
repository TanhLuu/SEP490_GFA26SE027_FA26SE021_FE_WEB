import { expect, test } from 'vitest';
import { tenantColorStyle } from '@/features/tenant/model/tenantColors';

function luminance(hex: string | undefined) {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Expected a hex color token');
  return (
    [
      [1, 0.2126],
      [3, 0.7152],
      [5, 0.0722],
    ] as const
  ).reduce((sum, [offset, weight]) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    return sum + linear * weight;
  }, 0);
}

function contrast(first: string | undefined, second: string | undefined) {
  const light = Math.max(luminance(first), luminance(second));
  const dark = Math.min(luminance(first), luminance(second));
  return (light + 0.05) / (dark + 0.05);
}

test.each(['#BA3636', '#FFFF00', '#FFFFFF', '#000000'])(
  'WEB-THEME-007 accent %s remains readable as a badge and secondary button',
  (secondaryColor) => {
    const style = tenantColorStyle({ primaryColor: '#123456', secondaryColor }) as Record<
      string,
      string
    >;
    expect(contrast(style['--bc-color-brand-accent'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(style['--bc-color-brand-accent'], style['--bc-color-brand-accent-subtle']),
    ).toBeGreaterThanOrEqual(4.5);
    expect(contrast(style['--secondary-foreground'], style['--secondary'])).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      contrast(style['--secondary-foreground'], style['--secondary-hover']),
    ).toBeGreaterThanOrEqual(4.5);
  },
);

test('WEB-THEME-008 absent secondary color has a readable primary fallback', () => {
  const style = tenantColorStyle({ primaryColor: '#FFFF00', secondaryColor: null }) as Record<
    string,
    string
  >;
  expect(
    contrast(style['--bc-color-brand-accent'], style['--bc-color-brand-accent-subtle']),
  ).toBeGreaterThanOrEqual(4.5);
  expect(style['--secondary']).toBeUndefined();
});
