import { BrandSymbol } from './BrandSymbol';

export interface BrandMarkProps {
  /** Hide the wordmark when the surrounding UI already names the product. */
  compact?: boolean;
  /** `inverse` for use on the primary-colored brand panel. */
  tone?: 'default' | 'inverse';
}

export function BrandMark({ compact = false, tone = 'default' }: BrandMarkProps) {
  const inverse = tone === 'inverse';
  const textColor = inverse ? 'text-white' : 'text-fg';

  return (
    <span className={`inline-flex items-center gap-2.5 ${textColor}`}>
      <BrandSymbol />
      {compact ? (
        <span className="sr-only">BizConnect</span>
      ) : (
        <span className="text-title tracking-tight font-bold">BizConnect</span>
      )}
    </span>
  );
}
