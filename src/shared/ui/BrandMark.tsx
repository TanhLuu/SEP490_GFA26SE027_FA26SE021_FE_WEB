export interface BrandMarkProps {
  /** Hide the wordmark when the surrounding UI already names the product. */
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <span className="inline-flex items-center gap-2 text-fg">
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-button text-fg-on-action"
      >
        BC
      </span>
      {compact ? (
        <span className="sr-only">BizConnect</span>
      ) : (
        <span className="text-title">BizConnect</span>
      )}
    </span>
  );
}
