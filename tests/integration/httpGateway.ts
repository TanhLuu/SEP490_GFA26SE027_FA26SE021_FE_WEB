import { expect, vi } from 'vitest';

export interface CapturedRequest {
  method: string;
  target: string;
  headers: Headers;
  body: unknown;
}

function target(url: URL): string {
  const query = new URLSearchParams(url.search);
  query.sort();
  return `${url.pathname}${query.size ? `?${query}` : ''}`;
}

export function json(body: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Only fetch is replaced: session, API modules, HTTP decoding and React remain real. */
export class HttpGateway {
  readonly requests: CapturedRequest[] = [];
  private readonly unexpected: string[] = [];
  private readonly replies: {
    method: string;
    target: string;
    respond: () => Response | Promise<Response>;
  }[] = [];

  constructor() {
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(
        input instanceof Request ? input.url : String(input),
        window.location.origin,
      );
      const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
      const request: CapturedRequest = {
        method,
        target: target(url),
        headers: new Headers(init?.headers),
        body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : init?.body,
      };
      this.requests.push(request);
      const index = this.replies.findIndex(
        (reply) => reply.method === method && reply.target === request.target,
      );
      const reply = index < 0 ? undefined : this.replies.splice(index, 1)[0];
      if (!reply) {
        this.unexpected.push(`${method} ${request.target}`);
        throw new Error('HTTP request was not declared by this test');
      }
      return reply.respond();
    });
  }

  expect(method: string, path: string, respond: () => Response | Promise<Response>): void {
    this.replies.push({ method, target: target(new URL(path, window.location.origin)), respond });
  }

  reply(method: string, path: string, body: unknown, status = 200): void {
    this.expect(method, path, () => json(body, status));
  }

  assertDone(): void {
    // Product error handling must not conceal an unexpected request or a swallowed assertion.
    expect(this.unexpected, 'Unexpected HTTP requests').toEqual([]);
    expect(
      this.replies.map((reply) => `${reply.method} ${reply.target}`),
      'Missing HTTP requests',
    ).toEqual([]);
  }
}

export function deferred<T>() {
  let complete: ((value: T) => void) | undefined;
  const promise = new Promise<T>((resolve) => {
    complete = resolve;
  });
  return {
    promise,
    resolve(value: T) {
      if (!complete) throw new Error('Deferred promise was not initialized');
      complete(value);
    },
  };
}
