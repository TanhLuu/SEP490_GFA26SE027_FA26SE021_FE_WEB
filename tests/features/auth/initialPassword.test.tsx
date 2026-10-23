import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, SESSION_STORAGE_KEY } from '@tests/helpers/renderApp';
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
});
