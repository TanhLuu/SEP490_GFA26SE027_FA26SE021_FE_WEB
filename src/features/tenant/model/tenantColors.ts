import type { CSSProperties } from 'react';

export type TenantColors = { primaryColor: string | null; secondaryColor: string | null };
const HEX = /^#[0-9a-f]{6}$/i;
type RGB = [number, number, number];
function rgb(value: string): RGB {
  return [1, 3, 5].map((offset) => parseInt(value.slice(offset, offset + 2), 16)) as RGB;
}
function hex(value: RGB) {
  return '#' + value.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
}
function blend(value: RGB, target: number, weight: number): RGB {
  return value.map((n) => n * (1 - weight) + target * weight) as RGB;
}
function luminance(value: RGB) {
  const linear = (n: number) => {
    const s = n / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return linear(value[0]) * 0.2126 + linear(value[1]) * 0.7152 + linear(value[2]) * 0.0722;
}
function actionColor(value: RGB, background: RGB = [255, 255, 255]): RGB {
  let result = value.map(Math.round) as RGB;
  // Darken light brand colors until text and its background reach 4.5:1.
  while ((luminance(background) + 0.05) / (luminance(result) + 0.05) < 4.5)
    result = blend(result, 0, 0.05).map(Math.round) as RGB;
  return result;
}
export function tenantColorStyle(colors: TenantColors | null | undefined): CSSProperties {
  const style: Record<string, string> = {};
  if (colors?.primaryColor && HEX.test(colors.primaryColor)) {
    const base = actionColor(rgb(colors.primaryColor));
    const primary = hex(base);
    style['--bc-color-action-primary'] = hex(base);
    style['--bc-color-action-primary-hover'] = hex(blend(base, 0, 0.12));
    style['--bc-color-action-primary-pressed'] = hex(blend(base, 0, 0.24));
    style['--bc-color-action-primary-subtle'] = hex(blend(base, 255, 0.92));
    style['--bc-color-focus-ring'] = hex(base);
    style['--primary'] = primary;
    style['--primary-foreground'] = '#ffffff';
    style['--primary-hover'] = hex(blend(base, 0, 0.12));
    style['--primary-pressed'] = hex(blend(base, 0, 0.24));
    style['--bc-color-text-on-action'] = '#ffffff';
  }
  if (colors?.secondaryColor && HEX.test(colors.secondaryColor)) {
    const base = rgb(colors.secondaryColor);
    const secondary = hex(blend(base, 255, 0.9));
    const hover = hex(blend(base, 255, 0.82));
    const secondaryForeground = hex(actionColor(base, rgb(hover)));
    style['--bc-color-action-secondary'] = secondary;
    style['--bc-color-action-secondary-text'] = secondaryForeground;
    style['--secondary'] = secondary;
    style['--secondary-foreground'] = secondaryForeground;
    style['--secondary-hover'] = hover;
  }
  const accent =
    colors?.secondaryColor && HEX.test(colors.secondaryColor)
      ? colors.secondaryColor
      : colors?.primaryColor && HEX.test(colors.primaryColor)
        ? colors.primaryColor
        : null;
  if (accent) {
    const base = rgb(accent);
    style['--bc-color-brand-accent'] = hex(actionColor(base, rgb(hex(blend(base, 255, 0.82)))));
    style['--bc-color-brand-accent-subtle'] = hex(blend(base, 255, 0.9));
    style['--bc-color-brand-accent-border'] = hex(blend(base, 255, 0.68));
  }
  return style as CSSProperties;
}
