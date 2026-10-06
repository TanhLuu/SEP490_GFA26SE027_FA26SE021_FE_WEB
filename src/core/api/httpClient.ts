import { appConfig } from '@/app/config/env';
import {
  AppError,
  errorFromResponse,
  isAbortError,
  isSessionChallenge,
  normalizeError,
} from '@/core/errors';

/**
 * Bridge implemented by core/auth. Keeps the HTTP client free of session/storage knowledge while
 * still letting it inject the access token and coordinate a single refresh on 401.
 */
export interface AuthBridge {
  getAccessToken(): string | null;
  /** Single-flight refresh. Resolves the new access token, or null when the session is gone. */
  refreshAccessToken(): Promise<string | null>;
  onAuthenticationLost(): void;
}

let authBridge: AuthBridge | null = null;

export function registerAuthBridge(bridge: AuthBridge | null): void {
  authBridge = bridge;
}

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: Record<string, string | number | null | undefined>;
  /**
   * Attach the Bearer access token. Only a session-challenge 401 (see isSessionChallenge) triggers
   * one refresh and one retry; business 401s are returned to the caller unchanged.
   */
  authenticated?: boolean;
  replayOnUnauthorized?: boolean;
  signal?: AbortSignal;
}

function buildUrl(path: string, query: ApiRequestOptions['query']): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== null && value !== undefined) params.set(key, String(value));
  }
  const search = params.toString();
  return `${appConfig.apiGatewayUrl}${path}${search ? `?${search}` : ''}`;
}

function createCorrelationId(): string {
  return `web-${crypto.randomUUID()}`;
}

async function send(
  url: string,
  options: ApiRequestOptions,
  accessToken: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Correlation-ID': createCorrelationId(),
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    return await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      cache: 'no-store',
      credentials: 'omit',
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw normalizeError(error);
  }
}

async function readBody<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AppError({ category: 'unexpected', status: response.status });
  }
}

/**
 * Single entry point for backend calls (API Gateway). Errors are always thrown as AppError
 * (or an AbortError when the caller cancelled).
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const url = buildUrl(path, options.query);

  if (!options.authenticated) {
    const response = await send(url, options, null);
    if (!response.ok) throw await errorFromResponse(response);
    return readBody<T>(response);
  }

  const bridge = authBridge;
  let token = bridge?.getAccessToken() ?? (await bridge?.refreshAccessToken()) ?? null;
  if (!bridge || !token) {
    bridge?.onAuthenticationLost();
    throw new AppError({ category: 'unauthorized', status: 401 });
  }

  const response = await send(url, options, token);
  if (response.ok) return readBody<T>(response);

  const error = await errorFromResponse(response);
  // A business 401 (wrong current password, invalid MFA code, …) belongs to the caller: no refresh,
  // no replay of the request and no sign-out.
  if (!isSessionChallenge(error)) throw error;

  // Session challenge: rotate once (single-flight in the bridge) and retry exactly once. Never loop.
  token = await bridge.refreshAccessToken();
  if (!token) {
    bridge.onAuthenticationLost();
    throw error;
  }
  if (options.replayOnUnauthorized === false) throw error;
  const retried = await send(url, options, token);
  if (retried.ok) return readBody<T>(retried);

  const retryError = await errorFromResponse(retried);
  if (isSessionChallenge(retryError)) bridge.onAuthenticationLost();
  throw retryError;
}
