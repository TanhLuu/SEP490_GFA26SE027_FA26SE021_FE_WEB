import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, SESSION_STORAGE_KEY } from '@tests/helpers/renderApp';
import { problem } from '@tests/mocks/iamFixtures';
import { installIamServer } from '@tests/mocks/iamServer';

const TEMPORARY = 'Temporary-Sample42!';
const NEW_PASSWORD = 'NewPassword-Sample42!';
function setup(expiresAt = new Date(Date.now() + 300_000).toISOString()) {
  const server = installIamServer({
    'POST /iam/api/auth/login': () => ({
      status: 200,
      body: {
        authenticationStatus: 'PASSWORD_CHANGE_REQUIRED',
        mfaChallengeToken: 'password-challenge',
        challengeExpiresAt: expiresAt,
        availableMethods: ['PASSWORD_CHANGE'],
      },
    }),
    'POST /iam/api/auth/initial-password': () => ({ status: 204 }),
  });
  const app = renderApp('/login');
  return { ...app, server };
}
async function login(user: ReturnType<typeof setup>['user']) {
  await user.type(await screen.findByLabelText(/^Email/), 'operator@example.test');
  await user.type(screen.getByLabelText(/^Mật khẩu/), TEMPORARY);
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  await screen.findByRole('heading', { name: 'Đổi mật khẩu lần đầu' });
}
async function change(user: ReturnType<typeof setup>['user']) {
  await user.type(screen.getByLabelText(/^Mật khẩu mới/), NEW_PASSWORD);
  await user.type(screen.getByLabelText(/^Nhập lại mật khẩu mới/), NEW_PASSWORD);
  await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
}
describe('Initial temporary password', () => {
  it('does not establish a session and returns to login after changing the initial password', async () => {
    const { user, server, storage, router } = setup();
    await login(user);
    expect(storage.get(SESSION_STORAGE_KEY)).toBeNull();
    expect(server.callsTo('GET /iam/api/accounts/me')).toHaveLength(0);
    await change(user);
    await screen.findByRole('heading', { name: 'Đăng nhập' });
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByLabelText(/^Mật khẩu/)).toHaveValue('');
    expect(server.callsTo('POST /iam/api/auth/initial-password')[0]?.body).toEqual({
      challengeToken: 'password-challenge',
      newPassword: NEW_PASSWORD,
    });
    expect(server.callsTo('POST /iam/api/auth/initial-password')[0]?.authorization).toBeNull();
    expect(storage.get(SESSION_STORAGE_KEY)).toBeNull();
    expect(server.callsTo('POST /iam/api/auth/mfa/verify')).toHaveLength(0);
  });
  it('preserves the password draft on backend validation failure and allows retry', async () => {
    const { user, server, storage } = setup();
    server.on('POST /iam/api/auth/initial-password', () => problem(400, 'PASSWORD_UNCHANGED'));
    await login(user);
    await change(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mật khẩu mới phải khác mật khẩu tạm.',
    );
    expect(screen.getByLabelText(/^Mật khẩu mới/)).toHaveValue(NEW_PASSWORD);
    expect(screen.getByLabelText(/^Nhập lại mật khẩu mới/)).toHaveValue(NEW_PASSWORD);
    expect(storage.get(SESSION_STORAGE_KEY)).toBeNull();
    server.on('POST /iam/api/auth/initial-password', () => ({ status: 204 }));
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    await screen.findByRole('heading', { name: 'Đăng nhập' });
    expect(server.callsTo('POST /iam/api/auth/initial-password')).toHaveLength(2);
  });
  it('rejects expired challenges without sending a password', async () => {
    const { user, server } = setup(new Date(Date.now() - 1000).toISOString());
    await login(user);
    await change(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Phiên xác thực đã hết hạn');
    expect(server.callsTo('POST /iam/api/auth/initial-password')).toHaveLength(0);
  });
  it('clears the pending challenge when returning to login', async () => {
    const { user, router, storage } = setup();
    await login(user);
    await user.type(screen.getByLabelText(/^Mật khẩu mới/), NEW_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Quay lại đăng nhập' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(storage.get(SESSION_STORAGE_KEY)).toBeNull();
  });
});
