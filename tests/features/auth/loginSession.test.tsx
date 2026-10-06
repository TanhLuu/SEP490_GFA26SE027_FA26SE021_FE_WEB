import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { persistedSession, renderApp, SESSION_STORAGE_KEY } from '@tests/helpers/renderApp';
import { problem, tokenPair } from '@tests/mocks/iamFixtures';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { createMemoryStore } from '@/core/storage';

const PASSWORD = 'Sample#Pass2026';

async function submitLogin(
  user: ReturnType<typeof renderApp>['user'],
  email = 'owner@example.com',
) {
  await user.type(await screen.findByLabelText(/^Email/), email);
  await user.type(screen.getByLabelText(/^Mật khẩu/), PASSWORD);
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
}

describe('Login and session', () => {
  it('signs in, keeps only the refresh token in storage and lands on the account page', async () => {
    const pair = tokenPair();
    const server = installIamServer({
      ...signedInHandlers(),
      'POST /iam/api/auth/login': () => ({ status: 200, body: pair }),
    });
    const { user, router, storage } = renderApp('/login');

    await submitLogin(user, ' Owner@Example.com ');

    expect(await screen.findByRole('heading', { name: 'Tài khoản của tôi' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/account');
    expect(server.callsTo('POST /iam/api/auth/login')[0]?.body).toEqual({
      email: 'owner@example.com',
      password: PASSWORD,
    });
    expect(server.callsTo('GET /iam/api/accounts/me')[0]?.authorization).toBe(
      `Bearer ${pair.accessToken}`,
    );
    const stored = storage.get(SESSION_STORAGE_KEY) ?? '';
    expect(stored).toContain(pair.refreshToken);
    expect(stored).not.toContain(pair.accessToken);
    expect(stored).not.toContain(PASSWORD);
  });

  it('shows the IAM credential error and stays on the login page', async () => {
    installIamServer({
      'POST /iam/api/auth/login': () => problem(401, 'INVALID_CREDENTIALS'),
    });
    const { user, router } = renderApp('/login');

    await submitLogin(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.');
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByLabelText(/^Mật khẩu/)).toHaveValue('');
  });

  it('redirects a guest from a protected route to login and restores it afterwards', async () => {
    installIamServer({
      ...signedInHandlers(),
      'POST /iam/api/auth/login': () => ({ status: 200, body: tokenPair() }),
    });
    const { user, router } = renderApp('/account');

    expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');

    await submitLogin(user);

    await waitFor(() => expect(router.state.location.pathname).toBe('/account'));
  });

  it('completes the MFA challenge and routes a SUPER_ADMIN to the platform surface', async () => {
    const server = installIamServer({
      ...signedInHandlers({ roles: ['SUPER_ADMIN'] }),
      'POST /iam/api/auth/login': () => ({
        status: 200,
        body: {
          authenticationStatus: 'MFA_REQUIRED',
          mfaChallengeToken: 'test-challenge',
          challengeExpiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
          availableMethods: ['TOTP', 'RECOVERY_CODE'],
        },
      }),
      'POST /iam/api/auth/mfa/verify': () => ({ status: 200, body: tokenPair() }),
    });
    const { user, router, storage } = renderApp('/login');

    await submitLogin(user);
    expect(await screen.findByRole('heading', { name: 'Xác thực hai lớp' })).toBeInTheDocument();
    // A challenge is not a session: nothing is persisted until MFA succeeds.
    expect(storage.get(SESSION_STORAGE_KEY)).toBeNull();

    await user.type(screen.getByLabelText(/Mã xác thực 6 số/), '123456');
    await user.click(screen.getByRole('button', { name: 'Xác minh' }));

    expect(
      await screen.findByRole('heading', { name: 'Khu vực quản trị nền tảng' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin');
    expect(server.callsTo('POST /iam/api/auth/mfa/verify')[0]?.body).toEqual({
      challengeToken: 'test-challenge',
      code: '123456',
    });
  });

  it('restores a persisted session on startup through a single refresh', async () => {
    const server = installIamServer(signedInHandlers());
    const storage = createMemoryStore();
    persistedSession(storage, 'test-refresh-persisted');

    renderApp('/', { storage });

    expect(await screen.findByRole('heading', { name: 'Tài khoản của tôi' })).toBeInTheDocument();
    const refreshCalls = server.callsTo('POST /iam/api/auth/refresh');
    expect(refreshCalls).toHaveLength(1);
    expect(refreshCalls[0]?.body).toEqual({ refreshToken: 'test-refresh-persisted' });
  });

  it('logs out through IAM, clears stored tokens and returns to login', async () => {
    const server = installIamServer(signedInHandlers());
    const storage = createMemoryStore();
    persistedSession(storage);
    const { user, router } = renderApp('/account', { storage });

    await user.click(await screen.findByRole('button', { name: 'Đăng xuất' }));

    expect(await screen.findByText('Bạn đã đăng xuất.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(server.callsTo('POST /iam/api/auth/logout')).toHaveLength(1);
    expect(storage.get(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('denies the platform surface to an account without the SUPER_ADMIN role', async () => {
    installIamServer(signedInHandlers({ roles: [] }));
    const storage = createMemoryStore();
    persistedSession(storage);

    renderApp('/admin', { storage });

    expect(
      await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập trang này.' }),
    ).toBeInTheDocument();
  });
});
