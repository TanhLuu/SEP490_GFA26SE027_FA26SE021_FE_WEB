/** SA-only connection symbol based on the supplied brand reference. */
export function SuperAdminBrand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="sa-brand">
      <span className="sa-brand-symbol" aria-hidden="true">
        <img src="/brand/bizconnect-symbol.svg" alt="" width="44" height="44" />
      </span>
      <span className={compact ? 'sr-only' : 'sa-brand-wordmark'}>BizConnect</span>
    </span>
  );
}
