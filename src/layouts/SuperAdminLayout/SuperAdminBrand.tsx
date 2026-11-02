/** SA-only connection symbol based on the supplied brand reference. */
export function SuperAdminBrand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="sa-brand">
      <span className="sa-brand-wordmark" aria-label={compact ? 'BizConnect' : undefined}>
        {compact ? 'BC' : 'BizConnect'}
        <span aria-hidden="true">.</span>
      </span>
    </span>
  );
}
