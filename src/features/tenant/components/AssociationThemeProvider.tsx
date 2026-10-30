import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import {
  AssociationThemeContext,
  type AssociationBrandColors,
  type AssociationTheme,
} from './AssociationThemeContext';
const STORAGE_KEY = 'bizconnect_association_theme';
const BRAND_STORAGE_KEY = 'bizconnect_association_brand_colors';
const BRAND_COLOR_PATTERN = /^#[\da-f]{6}$/i;

const DEFAULT_BRAND_COLORS: AssociationBrandColors = {
  primaryColor: null,
  secondaryColor: null,
};

function foregroundFor(color: string): string {
  const channels = color.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  if (!channels) return '#ffffff';
  const [red = 1, green = 1, blue = 1] = channels
    .slice(1)
    .map((value) => Number.parseInt(value, 16) / 255);
  const linear = (value: number) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const luminance = 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
  return luminance > 0.179 ? '#0f1d30' : '#ffffff';
}

function getInitialTheme(): AssociationTheme {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function getInitialBrandColors(): AssociationBrandColors {
  try {
    const stored = localStorage.getItem(BRAND_STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'primaryColor' in parsed &&
        'secondaryColor' in parsed
      ) {
        const { primaryColor, secondaryColor } = parsed;
        return {
          primaryColor:
            typeof primaryColor === 'string' && BRAND_COLOR_PATTERN.test(primaryColor)
              ? primaryColor
              : null,
          secondaryColor:
            typeof secondaryColor === 'string' && BRAND_COLOR_PATTERN.test(secondaryColor)
              ? secondaryColor
              : null,
        };
      }
    }
  } catch {
    // Ignore stale or unavailable local storage.
  }
  return DEFAULT_BRAND_COLORS;
}

export function AssociationThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<AssociationTheme>(getInitialTheme);
  const [brandColors, setBrandColors] = useState<AssociationBrandColors>(getInitialBrandColors);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Keep the selected theme for this session when storage is unavailable.
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(brandColors));
    } catch {
      // Keep the selected brand colors for this session when storage is unavailable.
    }
  }, [brandColors]);

  const brandStyle = {
    ...(brandColors.primaryColor && BRAND_COLOR_PATTERN.test(brandColors.primaryColor)
      ? {
          '--association-primary': brandColors.primaryColor,
          '--primary': brandColors.primaryColor,
          '--primary-foreground': foregroundFor(brandColors.primaryColor),
          '--bc-color-action-primary': brandColors.primaryColor,
          '--bc-color-text-on-action': foregroundFor(brandColors.primaryColor),
          '--bc-color-action-primary-subtle': `color-mix(in srgb, ${brandColors.primaryColor} 12%, var(--bc-color-bg-surface))`,
        }
      : {}),
    ...(brandColors.secondaryColor && BRAND_COLOR_PATTERN.test(brandColors.secondaryColor)
      ? { '--association-secondary': brandColors.secondaryColor }
      : {}),
  } as CSSProperties;

  return (
    <AssociationThemeContext.Provider
      value={{
        theme,
        toggleTheme: () => setTheme((current) => (current === 'dark' ? 'light' : 'dark')),
        brandColors,
        setBrandColors,
      }}
    >
      <div className="aa-theme association-workspace" data-theme={theme} style={brandStyle}>
        {children}
      </div>
    </AssociationThemeContext.Provider>
  );
}
