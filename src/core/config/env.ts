/**
 * Runtime configuration resolved from Vite environment variables and, in a deployed container,
 * from `/config.js`. Deployment-specific origins belong in environment files, never in feature code.
 */
export interface AppConfig {
  /** API Gateway origin without trailing slash. Empty string means same-origin requests. */
  readonly apiGatewayUrl: string;
  /** Realtime hubs (chat, notifications). Disabled only by an explicit `VITE_REALTIME_ENABLED=false`. */
  readonly realtimeEnabled: boolean;
  /**
   * Hosts under which `<label>.<host>` is an association portal (for example `localhost`,
   * `bizconnect.vn`). From `/config.js`, else `VITE_TENANT_BASE_DOMAINS` (comma-separated);
   * empty disables portals.
   */
  readonly tenantBaseDomains: readonly string[];
}

/** Written by the web container at start-up into `/config.js`; absent during development. */
interface RuntimeConfig {
  readonly tenantBaseDomains?: string;
}

const runtimeConfig: RuntimeConfig =
  (globalThis as { __BIZCONNECT_CONFIG__?: RuntimeConfig }).__BIZCONNECT_CONFIG__ ?? {};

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
  // A deployed container sets the base domain at run time, so one image serves any domain.
  tenantBaseDomains: parseBaseDomains(
    runtimeConfig.tenantBaseDomains || import.meta.env.VITE_TENANT_BASE_DOMAINS,
  ),
});
