import { describe, expect, it, vi } from 'vitest';
import { apiRequest, apiDownload, apiStream, registerAuthBridge } from '@/core/api';
import { createAuthSession } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { persistedSession } from '@tests/helpers/renderApp';
import { problem, tokenPair } from '@tests/mocks/iamFixtures';
import { installIamServer } from '@tests/mocks/iamServer';

describe('Authenticated requests', () => {
  it('shares one refresh across concurrent 401s and retries each request once', async () => {
    let refreshes = 0;
    const server = installIamServer({
      'POST /iam/api/auth/refresh': async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { status: 200, body: tokenPair({ accessToken: `rotated-${refreshes}` }) };
      },
      'GET /iam/api/accounts/me': (request) =>
        request.authorization === 'Bearer rotated-1'
          ? { status: 200, body: { ok: true } }
          : problem(401, 'UNAUTHORIZED'),
    });
    const storage = createMemoryStore();
    persistedSession(storage);
    createAuthSession({ storage });

    const results = await Promise.all([
      apiRequest('/iam/api/accounts/me', { authenticated: true }),
      apiRequest('/iam/api/accounts/me', { authenticated: true }),
    ]);

    expect(results).toEqual([{ ok: true }, { ok: true }]);
    // IAM revokes a session when a refresh token is reused, so rotation must be single-flight.
    expect(server.callsTo('POST /iam/api/auth/refresh')).toHaveLength(1);
  });

  it('clears the session when IAM rejects the refresh token', async () => {
    installIamServer({
      'POST /iam/api/auth/refresh': () => problem(401, 'INVALID_REFRESH_TOKEN'),
    });
    const storage = createMemoryStore();
    persistedSession(storage);
    const session = createAuthSession({ storage });

    await expect(apiRequest('/iam/api/accounts/me', { authenticated: true })).rejects.toMatchObject(
      {
        category: 'unauthorized',
      },
    );
    expect(storage.get('bizconnect.iam.session')).toBeNull();
    expect(session.getSnapshot().status).toBe('unauthenticated');
  });
});

describe('Private document transport', () => {
  it('sends the same bearer token with real multipart bytes and a browser boundary, and downloads binary unchanged', async () => {
    registerAuthBridge({
      getAccessToken: () => 'controlled-document-token',
      refreshAccessToken: async () => null,
      onAuthenticationLost: () => undefined,
    });
    const file = new File(['%PDF-1.7 evidence'], 'legal.pdf', { type: 'application/pdf' });
    const body = new FormData();
    body.set('file', file);
    body.set('version', '4');
    body.set('documentType', 'BUSINESS_REGISTRATION_CERTIFICATE');
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(new Headers(init?.headers).get('Authorization')).toBe(
        'Bearer controlled-document-token',
      );
      if (init?.method === 'POST') {
        expect(init.body).toBe(body);
        expect(new Headers(init.headers).has('Content-Type')).toBe(false);
        return new Response('{}', { status: 201, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('%PDF-1.7 evidence', {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="legal.pdf"',
        },
      });
    });
    vi.stubGlobal('fetch', fetch);
    await apiRequest('/company-membership/api/business-registrations/id/documents/upload', {
      method: 'POST',
      body,
      authenticated: true,
      replayOnUnauthorized: false,
    });
    const downloaded = await apiDownload(
      '/company-membership/api/business-registrations/id/documents/doc/download',
      { authenticated: true },
    );
    expect(downloaded.fileName).toBe('legal.pdf');
    expect(await downloaded.blob.text()).toBe('%PDF-1.7 evidence');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('Streamed answers', () => {
  function events(...chunks: string[]) {
    const bytes = new TextEncoder();
    return new Response(
      new ReadableStream({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(bytes.encode(chunk));
          controller.close();
        },
      }),
      { headers: { 'Content-Type': 'text/event-stream' } },
    );
  }
  function bridge() {
    registerAuthBridge({
      getAccessToken: () => 'stream-token',
      refreshAccessToken: async () => null,
      onAuthenticationLost: () => undefined,
    });
  }

  it('relays deltas split across network chunks and resolves with the final answer', async () => {
    bridge();
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(new Headers(init?.headers).get('Accept')).toContain('text/event-stream');
      return events(
        'event: delta\ndata: {"text":"Phí "}\n\nevent: del',
        'ta\ndata: {"text":"hội viên"}\n\n',
        'event: done\ndata: {"status":"SUCCEEDED","content":"Phí hội viên [1]"}\n\n',
      );
    });
    vi.stubGlobal('fetch', fetch);
    const pieces: string[] = [];
    const answer = await apiStream('/company-membership/api/x/stream', {
      method: 'POST',
      body: {},
      authenticated: true,
      onDelta: (text) => pieces.push(text),
    });
    expect(pieces).toEqual(['Phí ', 'hội viên']);
    expect(answer).toEqual({ status: 'SUCCEEDED', content: 'Phí hội viên [1]' });
  });

  it('rejects on an error event or a stream that ends without an answer', async () => {
    bridge();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          events('event: delta\ndata: {"text":"x"}\n\nevent: error\ndata: {"code":"AI_X"}\n\n'),
        )
        .mockResolvedValueOnce(events('event: delta\ndata: {"text":"x"}\n\n')),
    );
    const options = { method: 'POST' as const, authenticated: true, onDelta: () => undefined };
    await expect(apiStream('/a', options)).rejects.toMatchObject({ code: 'AI_X' });
    await expect(apiStream('/a', options)).rejects.toMatchObject({ category: 'unexpected' });
  });
});
