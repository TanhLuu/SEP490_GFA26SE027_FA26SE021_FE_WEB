/**
 * Runtime configuration resolved from Vite environment variables.
 * Deployment-specific origins belong in environment files, never in feature code.
 */
export interface AppConfig {
  /** API Gateway origin without trailing slash. Empty string means same-origin requests. */
  readonly apiGatewayUrl: string;
  /** Realtime hubs (chat, notifications). Disabled only by an explicit `VITE_REALTIME_ENABLED=false`. */
  readonly realtimeEnabled: boolean;
  /**
   * Hosts under which `<label>.<host>` is an association portal (for example `localhost`,
   * `bizconnect.vn`). From `VITE_TENANT_BASE_DOMAINS` (comma-separated); empty disables portals.
   */
  readonly tenantBaseDomains: readonly string[];
}

function normalizeOrigin(value: string | undefined): string {
  return (value ?? '').trim().replace(/\/+$/, '');
}

function parseBaseDomains(value: string | undefined): readonly string[] {
  return Object.freeze(
    // Local Vite development commonly runs on `<label>.localhost`; `.env.example` is
    // intentionally not loaded automatically, so keep that flow working in a fresh clone.
    (value ?? (import.meta.env.DEV ? 'localhost' : ''))
      .split(',')
      .map((domain) =>
        domain
          .trim()
          .toLowerCase()
          .replace(/^\.+|\.+$/g, ''),
      )
      .filter(Boolean),
  );
}

export const appConfig: AppConfig = Object.freeze({
  apiGatewayUrl: normalizeOrigin(import.meta.env.VITE_API_GATEWAY_URL),
  realtimeEnabled: import.meta.env.VITE_REALTIME_ENABLED !== 'false',
  tenantBaseDomains: parseBaseDomains(import.meta.env.VITE_TENANT_BASE_DOMAINS),
});
