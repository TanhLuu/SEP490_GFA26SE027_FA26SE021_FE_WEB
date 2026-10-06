export interface BrandMarkProps {
  /** Hide the wordmark when the surrounding UI already names the product. */
  compact?: boolean;
  /** `inverse` for use on the primary-colored brand panel. */
  tone?: 'default' | 'inverse';
}

export function BrandMark({ compact = false, tone = 'default' }: BrandMarkProps) {
  const inverse = tone === 'inverse';
  return (
    <span className={`inline-flex items-center gap-2 ${inverse ? 'text-fg-on-action' : 'text-fg'}`}>
      <span
        aria-hidden="true"
        className={[
          'inline-flex h-8 w-8 items-center justify-center rounded-md text-button',
          inverse ? 'bg-surface text-primary' : 'bg-primary text-fg-on-action shadow-card',
        ].join(' ')}
      >
        BC
      </span>
      {compact ? (
        <span className="sr-only">BizConnect</span>
      ) : (
        <span className="text-title tracking-tight">BizConnect</span>
      )}
    </span>
  );
}
