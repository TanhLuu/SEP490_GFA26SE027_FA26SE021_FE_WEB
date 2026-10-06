import { describe, expect, it } from 'vitest';
import { apiRequest } from '@/core/api';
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
