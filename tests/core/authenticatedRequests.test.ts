import { describe, expect, it, vi } from 'vitest';
import { apiRequest, apiDownload, registerAuthBridge } from '@/core/api';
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
