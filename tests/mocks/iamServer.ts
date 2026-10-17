import { vi } from 'vitest';
import { accountProfile, platformPermissions, tokenPair } from './iamFixtures';

export interface MockReply {
  status: number;
  body?: unknown;
}

export interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
  authorization: string | null;
  query: URLSearchParams;
}

type Handler = (request: RecordedRequest) => MockReply | Promise<MockReply>;

/**
 * Minimal in-memory stand-in for the API Gateway `/iam` routes. Tests register handlers per
 * "METHOD /path"; unknown routes answer 404 so accidental calls fail loudly. Never hits a network.
 */
export function installIamServer(initial: Record<string, Handler> = {}) {
  const handlers = new Map<string, Handler>(Object.entries(initial));
  const requests: RecordedRequest[] = [];

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const headers = new Headers(init?.headers);
    const request: RecordedRequest = {
      method: init?.method ?? 'GET',
      path: url.pathname,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      authorization: headers.get('Authorization'),
      query: url.searchParams,
    };
    requests.push(request);
    const handler = handlers.get(`${request.method} ${request.path}`);
    const reply = handler ? await handler(request) : { status: 404, body: { code: 'NOT_FOUND' } };
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
      status: reply.status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);

  return {
    requests,
    on(route: string, handler: Handler) {
      handlers.set(route, handler);
    },
    callsTo(route: string) {
      return requests.filter((request) => `${request.method} ${request.path}` === route);
    },
  };
}

/** Handlers for a signed-in account: profile, platform-scope roles, refresh and logout. */
export function signedInHandlers(options: { roles?: string[] } = {}): Record<string, Handler> {
  return {
    'GET /iam/api/accounts/me': () => ({ status: 200, body: accountProfile() }),
    'GET /iam/api/accounts/me/permissions': () => ({
      status: 200,
      body: platformPermissions(options.roles),
    }),
    'GET /iam/api/accounts/me/tenant-access': () => ({ status: 204 }),
    // No Company owner assignment unless a test grants one.
    'GET /iam/api/accounts/me/company-access': () => ({ status: 204 }),
    'POST /iam/api/auth/refresh': () => ({ status: 200, body: tokenPair() }),
    'POST /iam/api/auth/logout': () => ({ status: 204 }),
  };
}
