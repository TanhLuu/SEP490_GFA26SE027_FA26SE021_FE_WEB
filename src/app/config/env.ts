/**
 * Runtime configuration resolved from Vite environment variables.
 * Deployment-specific origins belong in environment files, never in feature code.
 */
export interface AppConfig {
  /** API Gateway origin without trailing slash. Empty string means same-origin requests. */
  readonly apiGatewayUrl: string;
}

function normalizeOrigin(value: string | undefined): string {
  return (value ?? '').trim().replace(/\/+$/, '');
}

export const appConfig: AppConfig = Object.freeze({
  apiGatewayUrl: normalizeOrigin(import.meta.env.VITE_API_GATEWAY_URL),
});
