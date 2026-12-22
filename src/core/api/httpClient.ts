import { appConfig } from '@/core/config/env';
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
  /** Identifies requests that outlive sign-out or an account switch. */
  getSessionId?(): string | null;
  /** Single-flight refresh. Resolves the new access token, or null when the session is gone. */
  refreshAccessToken(): Promise<string | null>;
  onAuthenticationLost(): void;
}

let authBridge: AuthBridge | null = null;

export function registerAuthBridge(bridge: AuthBridge | null): void {
  authBridge = bridge;
}

/**
 * Current access token for non-HTTP transports (realtime hubs). Refreshes once when the in-memory
 * token has expired; resolves null when there is no session.
 */
export async function currentAccessToken(): Promise<string | null> {
  const bridge = authBridge;
  if (!bridge) return null;
  return bridge.getAccessToken() ?? (await bridge.refreshAccessToken());
}

/** Gateway origin used to build absolute URLs (empty string means same origin). */
export function gatewayUrl(path: string): string {
  return `${appConfig.apiGatewayUrl}${path}`;
}

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/**
 * What a feature API function needs from its caller: cancellation and, for writes run through a
 * managed resource, whether a session-challenge 401 may replay the request after token rotation.
 */
export interface RequestContext {
  signal?: AbortSignal;
  replayOnUnauthorized?: boolean;
}

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  /** An array repeats its key: `status=A&status=B`. */
  query?: Record<string, string | number | readonly string[] | null | undefined>;
  /**
   * Attach the Bearer access token. Only a session-challenge 401 (see isSessionChallenge) triggers
   * one refresh and one retry; business 401s are returned to the caller unchanged.
   */
  authenticated?: boolean;
  replayOnUnauthorized?: boolean;
  signal?: AbortSignal;
  /** Accept header; JSON by default (file downloads accept any media type). */
  accept?: string;
}

function buildUrl(path: string, query: ApiRequestOptions['query']): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
    else if (value !== null && value !== undefined) params.set(key, String(value));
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
    Accept: options.accept ?? 'application/json',
    'X-Correlation-ID': createCorrelationId(),
  };
  const multipart = options.body instanceof FormData;
  if (options.body !== undefined && !multipart) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    // Authentication refresh may outlive the screen that requested this read.
    options.signal?.throwIfAborted();
    return await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body === undefined
          ? undefined
          : multipart
            ? (options.body as FormData)
            : JSON.stringify(options.body),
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
export function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return execute(path, options, readBody<T>);
}

export interface ApiStreamOptions extends ApiRequestOptions {
  /** Each piece of text as the server produces it. Pieces are provisional: the resolved value replaces them. */
  onDelta: (text: string) => void;
  onProgress?: (value: unknown) => void;
  timeoutMs?: number;
}

function parseEvent(block: string): { name: string; data: unknown } {
  let name = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) name = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
  }
  try {
    return { name, data: JSON.parse(data.join('\n')) as unknown };
  } catch {
    throw new AppError({ category: 'unexpected' });
  }
}

async function readStream<T>(
  response: Response,
  onDelta: (text: string) => void,
  onProgress?: (value: unknown) => void,
): Promise<T> {
  // A server that answers without streaming is still a complete answer.
  if (!response.headers.get('Content-Type')?.includes('text/event-stream'))
    return readBody<T>(response);
  const reader = response.body?.getReader();
  if (!reader) throw new AppError({ category: 'unexpected', status: response.status });
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let end: number;
    while ((end = buffer.indexOf('\n\n')) >= 0) {
      const event = parseEvent(buffer.slice(0, end));
      buffer = buffer.slice(end + 2);
      if (event.name === 'delta') {
        const text = (event.data as { text?: unknown } | null)?.text;
        if (typeof text === 'string') onDelta(text);
      } else if (event.name === 'progress') {
        onProgress?.(event.data);
      } else if (event.name === 'done') {
        void reader.cancel();
        return event.data as T;
      } else if (event.name === 'error') {
        void reader.cancel();
        const code = (event.data as { code?: unknown } | null)?.code;
        throw new AppError({
          category: 'unexpected',
          status: response.status,
          code: typeof code === 'string' ? code : undefined,
        });
      }
    }
    if (done) throw new AppError({ category: 'unexpected', status: response.status });
  }
}

/**
 * Server-sent events endpoint with the same token, refresh and error rules as apiRequest: relays
 * `delta` text while it arrives and resolves with the `done` payload; an `error` event rejects.
 */
export async function apiStream<T>(path: string, options: ApiStreamOptions): Promise<T> {
  const { onDelta, onProgress, timeoutMs, ...request } = options;
  const deadline = new AbortController();
  const timeout = timeoutMs ? setTimeout(() => deadline.abort(), timeoutMs) : undefined;
  const signal = timeoutMs
    ? request.signal
      ? AbortSignal.any([request.signal, deadline.signal])
      : deadline.signal
    : request.signal;
  try {
    return await execute(
      path,
      { accept: 'text/event-stream, application/json', ...request, signal },
      (response) => readStream<T>(response, onDelta, onProgress),
    );
  } finally {
    clearTimeout(timeout);
  }
}

/** Binary file returned by a download endpoint. */
export interface DownloadedFile {
  blob: Blob;
  /** Pages of a view-only document, from X-Page-Count when the response is one page image. */
  pageCount?: number | null;
  /** From Content-Disposition when the browser can read it (not exposed cross-origin). */
  fileName: string | null;
}

function fileNameFrom(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      return null;
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain?.[1] ?? null;
}

async function readFile(response: Response): Promise<DownloadedFile> {
  return {
    blob: await response.blob(),
    fileName: fileNameFrom(response.headers.get('Content-Disposition')),
    pageCount: Number(response.headers.get('X-Page-Count')) || null,
  };
}

/**
 * One page of a view-only document. The services answer it with a PNG of that page stamped with the
 * viewer (never the original file); `label` is the viewer name shown in the stamp.
 */
export interface DocumentPage {
  page: number;
  width: number;
  label: string;
}

export const documentPageQuery = (page?: DocumentPage) =>
  page ? { page: page.page, width: page.width, label: page.label } : undefined;

/** Authenticated binary download with the same token, refresh and error rules as apiRequest. */
export function apiDownload(
  path: string,
  options: ApiRequestOptions = {},
): Promise<DownloadedFile> {
  return execute(path, { accept: '*/*', ...options }, readFile);
}

async function execute<T>(
  path: string,
  options: ApiRequestOptions,
  read: (response: Response) => Promise<T>,
): Promise<T> {
  const url = buildUrl(path, options.query);

  if (!options.authenticated) {
    const response = await send(url, options, null);
    if (!response.ok) throw await errorFromResponse(response);
    return read(response);
  }

  const bridge = authBridge;
  let token = bridge?.getAccessToken() ?? null;
  const sessionId = bridge?.getSessionId?.();
  const sameSession = () => !bridge?.getSessionId || bridge.getSessionId() === sessionId;
  token ??= (await bridge?.refreshAccessToken()) ?? null;
  if (!sameSession()) throw new AppError({ category: 'unauthorized', status: 401 });
  if (!bridge || !token) {
    bridge?.onAuthenticationLost();
    throw new AppError({ category: 'unauthorized', status: 401 });
  }

  const response = await send(url, options, token);
  if (!sameSession()) throw new AppError({ category: 'unauthorized', status: 401 });
  if (response.ok) return read(response);

  const error = await errorFromResponse(response);
  // A business 401 (wrong current password, invalid MFA code, …) belongs to the caller: no refresh,
  // no replay of the request and no sign-out.
  if (!isSessionChallenge(error)) throw error;

  // Session challenge: rotate once (single-flight in the bridge) and retry exactly once. Never loop.
  token = await bridge.refreshAccessToken();
  if (!sameSession()) throw error;
  if (!token) {
    bridge.onAuthenticationLost();
    throw error;
  }
  if (options.replayOnUnauthorized === false) throw error;
  const retried = await send(url, options, token);
  if (!sameSession()) throw error;
  if (retried.ok) return read(retried);

  const retryError = await errorFromResponse(retried);
  if (isSessionChallenge(retryError)) bridge.onAuthenticationLost();
  throw retryError;
}
