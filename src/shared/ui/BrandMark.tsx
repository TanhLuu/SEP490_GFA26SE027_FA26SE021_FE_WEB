export interface BrandMarkProps {
  /** Hide the wordmark when the surrounding UI already names the product. */
  compact?: boolean;
  /** `inverse` for use on the primary-colored brand panel. */
  tone?: 'default' | 'inverse' | 'bni' | 'bni-inverse' | 'luxury';
  /** Remove border radius for sharp geometric branding. */
  sharp?: boolean;
}

export function BrandMark({ compact = false, tone = 'default', sharp = false }: BrandMarkProps) {
  const inverse = tone === 'inverse';
  const isBni = tone === 'bni';
  const isBniInverse = tone === 'bni-inverse';
  const isLuxury = tone === 'luxury';
  const hasBniBadge = isBni || isBniInverse;

  let textColor = 'text-fg';
  if (isLuxury) textColor = 'text-[#0F1D30] font-serif';
  else if (isBni) textColor = 'text-slate-900';
  else if (isBniInverse || inverse) textColor = 'text-white';

  return (
    <span className={`inline-flex items-center gap-2.5 ${textColor}`}>
      <span
        aria-hidden="true"
        className={[
          'inline-flex h-8 w-8 items-center justify-center text-xs font-serif font-medium tracking-wider',
          sharp || isLuxury ? 'rounded-none' : 'rounded-md',
          isLuxury
            ? 'bg-[#1A56DB] text-[#FFFFFF] border border-[#1A56DB] shadow-xs'
            : hasBniBadge
              ? 'bg-[#C8102E] text-white shadow-sm'
              : inverse
                ? 'bg-surface text-primary'
                : 'bg-primary text-fg-on-action shadow-card',
        ].join(' ')}
      >
        BC
      </span>
      {compact ? (
        <span className="sr-only">BizConnect</span>
      ) : (
        <span className={isLuxury ? 'text-lg font-serif tracking-tight text-[#0F1D30]' : 'text-title tracking-tight font-bold'}>
          BizConnect
        </span>
      )}
    </span>
  );
}
