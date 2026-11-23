export function initials(value: string) {
  const words = value.split(/\s+/).filter((word) => /^\p{L}/u.test(word));
  // A one-word short name is usually an acronym: keep its first two letters.
  if (words.length === 1) return (words[0] ?? '').slice(0, 2).toUpperCase();
  return words
    .slice(-2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
}

/** Deep surface in the association's own color (tenantColorStyle keeps it readable with white). */
export const BRAND_SURFACE = 'bg-[color-mix(in_srgb,var(--bc-color-action-primary)_78%,#050b18)]';
