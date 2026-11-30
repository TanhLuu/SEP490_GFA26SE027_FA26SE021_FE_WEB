import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AuthSessionProvider, useAuth, useAuthSession, type AuthSession } from '@/core/auth';
import { registerAuthBridge } from '@/core/api';
import { iamSessionApi } from '@/core/auth/iamSessionApi';
import { TenantSiteProvider } from '@/core/tenantSite';
import { GuestOnly, MobileAppOnly, RequireAuth, RequireSystemRole } from '@/app/router/guards';
import { MOBILE_APP_ONLY_PATH } from '@/app/router/landing';
import { authPaths } from '@/features/auth';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { HttpGateway, deferred, json } from './httpGateway';
import {
  accountReplies,
  installSessionLocks,
  profile,
  session,
  tokenPair,
} from './sessionFixtures';

let gateway: HttpGateway;
beforeEach(() => {
  installSessionLocks();
  gateway = new HttpGateway();
});
afterEach(() => {
  gateway.assertDone();
  registerAuthBridge(null);
  vi.unstubAllGlobals();
});

function PrivatePage() {
  const auth = useAuth();
  const current = useAuthSession();
  return (
    <>
      <p>Private area: {auth.account?.displayName}</p>
      <Link to="/association/companies">Company administration</Link>
      <button onClick={() => void current.logout()}>Logout</button>
    </>
  );
}
function MfaPage() {
  return <p>Challenge: {useAuth().pendingChallenge?.kind}</p>;
}
function mount(current: AuthSession, path = '/account/private') {
  return render(
    <AuthSessionProvider session={current}>
      <TenantSiteProvider hostname="localhost" baseDomains={['localhost']}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route element={<GuestOnly />}>
              <Route path={authPaths.login} element={<LoginPage />} />
            </Route>
            <Route path={authPaths.mfa} element={<MfaPage />} />
            <Route path={MOBILE_APP_ONLY_PATH} element={<MobileAppOnly />} />
            <Route element={<RequireAuth />}>
              <Route path="/account/private" element={<PrivatePage />} />
              <Route element={<RequireSystemRole role="ASSOCIATION_ADMIN" />}>
                <Route path="/association/support" element={<PrivatePage />} />
                <Route path="/association/companies" element={<PrivatePage />} />
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      </TenantSiteProvider>
    </AuthSessionProvider>,
  );
}
async function login() {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText(/^Email/), 'Owner@Example.com');
  await user.type(screen.getByLabelText(/^Mật khẩu/), 'integration-password');
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  return user;
}
function loginReplies(staff = true) {
  gateway.reply('POST', '/iam/api/auth/login', tokenPair());
  accountReplies(gateway, staff);
}

test('WEB-INT-AUTH-001 login sends credentials, discovers IAM authority and restores the guarded route', async () => {
  loginReplies();
  const current = session();
  mount(current);
  await login();
  expect(await screen.findByText('Private area: Integration Owner')).toBeVisible();
  expect(gateway.requests[0]?.body).toMatchObject({
    email: 'owner@example.com',
    password: 'integration-password',
  });
  expect(gateway.requests[0]?.headers.has('Authorization')).toBe(false);
  expect(
    gateway.requests.slice(1).every((r) => r.headers.get('Authorization') === 'Bearer access-a'),
  ).toBe(true);
  expect(current.getSnapshot().accessContext).toMatchObject({
    role: 'CUSTOM',
    scopeId: 'tenant-a',
  });
  expect(localStorage.getItem('bizconnect.iam.session')).not.toContain('access-a');
});

test('WEB-INT-AUTH-009 a business account is signed out and told to use the mobile app', async () => {
  loginReplies(false);
  gateway.reply('POST', '/iam/api/auth/logout', null, 204);
  const current = session();
  mount(current);
  await login();
  expect(await screen.findByText(/sử dụng ứng dụng BizConnect trên điện thoại/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Tải ứng dụng' })).toHaveAttribute(
    'href',
    '/download/BizConnect.apk',
  );
  expect(screen.queryByText('Private area: Integration Owner')).toBeNull();
  expect(current.getSnapshot().status).toBe('unauthenticated');
  expect(localStorage.getItem('bizconnect.iam.session')).toBeNull();
});

test('WEB-INT-AUTH-002 login failure shows feedback without creating or refreshing a session', async () => {
  gateway.reply('POST', '/iam/api/auth/login', { code: 'INVALID_CREDENTIALS' }, 401);
  const current = session();
  mount(current);
  await login();
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.getByLabelText(/^Mật khẩu/)).toHaveValue('');
  expect(current.getSnapshot().status).toBe('unauthenticated');
  expect(localStorage.getItem('bizconnect.iam.session')).toBeNull();
});

test('WEB-INT-AUTH-003 restoring a tab rotates the stored refresh token and reloads live authority', async () => {
  loginReplies();
  const first = session();
  const view = mount(first);
  await login();
  await screen.findByText('Private area: Integration Owner');
  view.unmount();
  gateway.reply('POST', '/iam/api/auth/refresh', tokenPair('b'));
  accountReplies(gateway, true);
  const restored = session();
  mount(restored);
  expect(await screen.findByText('Private area: Integration Owner')).toBeVisible();
  expect(gateway.requests[4]?.body).toEqual({ refreshToken: 'refresh-a' });
  expect(
    gateway.requests.slice(5).every((r) => r.headers.get('Authorization') === 'Bearer access-b'),
  ).toBe(true);
  expect(localStorage.getItem('bizconnect.iam.session')).toContain('refresh-b');
});

test('WEB-INT-AUTH-004 concurrent session challenges share one refresh and retry both reads with the rotated token', async () => {
  loginReplies();
  const current = session();
  mount(current);
  await login();
  await screen.findByText('Private area: Integration Owner');
  gateway.reply('GET', '/iam/api/accounts/me', { code: 'UNAUTHORIZED' }, 401);
  gateway.reply('GET', '/iam/api/accounts/me', { code: 'UNAUTHORIZED' }, 401);
  const refresh = deferred<Response>();
  gateway.expect('POST', '/iam/api/auth/refresh', () => refresh.promise);
  gateway.reply('GET', '/iam/api/accounts/me', profile);
  gateway.reply('GET', '/iam/api/accounts/me', profile);
  const reads = Promise.all([iamSessionApi.getMyProfile(), iamSessionApi.getMyProfile()]);
  await waitFor(() =>
    expect(gateway.requests.filter((r) => r.target === '/iam/api/auth/refresh')).toHaveLength(1),
  );
  refresh.resolve(json(tokenPair('b')));
  expect(await reads).toEqual([profile, profile]);
  expect(
    gateway.requests.slice(-2).every((r) => r.headers.get('Authorization') === 'Bearer access-b'),
  ).toBe(true);
});

test('WEB-INT-AUTH-005 rejected refresh clears persisted tokens and returns the protected UI to login', async () => {
  loginReplies();
  const current = session();
  mount(current);
  await login();
  await screen.findByText('Private area: Integration Owner');
  gateway.reply('GET', '/iam/api/accounts/me', { code: 'UNAUTHORIZED' }, 401);
  gateway.reply('POST', '/iam/api/auth/refresh', { code: 'INVALID_REFRESH_TOKEN' }, 401);
  await act(async () => {
    await expect(iamSessionApi.getMyProfile()).rejects.toMatchObject({ category: 'unauthorized' });
  });
  expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeVisible();
  expect(localStorage.getItem('bizconnect.iam.session')).toBeNull();
});

test('WEB-INT-AUTH-006 custom staff navigation follows IAM tenant permissions and denies company administration', async () => {
  loginReplies(true);
  const current = session();
  mount(current, '/association/support');
  const user = await login();
  await screen.findByText('Private area: Integration Owner');
  expect(current.getSnapshot().accessContext).toMatchObject({
    role: 'CUSTOM',
    scopeId: 'tenant-a',
  });
  await user.click(screen.getByRole('link', { name: 'Company administration' }));
  expect(await screen.findByText(/không có quyền/i)).toBeVisible();
  expect(screen.queryByText('Private area: Integration Owner')).toBeNull();
});

test('WEB-INT-AUTH-007 an MFA HTTP challenge navigates without storing a usable session', async () => {
  gateway.reply('POST', '/iam/api/auth/login', {
    authenticationStatus: 'MFA_REQUIRED',
    mfaChallengeToken: 'challenge-a',
    challengeExpiresAt: tokenPair().accessTokenExpiresAt,
    availableMethods: ['TOTP'],
  });
  const current = session();
  mount(current);
  await login();
  expect(await screen.findByText('Challenge: verify')).toBeVisible();
  expect(current.getSnapshot().status).toBe('unauthenticated');
  expect(localStorage.getItem('bizconnect.iam.session')).toBeNull();
});

test('WEB-INT-AUTH-008 logout clears local authority and the guarded route even when IAM is unreachable', async () => {
  loginReplies();
  const current = session();
  mount(current);
  const user = await login();
  await screen.findByText('Private area: Integration Owner');
  gateway.expect('POST', '/iam/api/auth/logout', () => {
    throw new TypeError('Simulated lost connection');
  });
  await user.click(screen.getByRole('button', { name: 'Logout' }));
  expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeVisible();
  expect(current.getSnapshot().accessContext.status).toBe('unresolved');
  expect(localStorage.getItem('bizconnect.iam.session')).toBeNull();
});

test('a late HTTP session challenge cannot sign out a newer sign-in', async () => {
  loginReplies();
  const current = session();
  mount(current);
  await login();
  await screen.findByText('Private area: Integration Owner');
  const oldResponse = deferred<Response>();
  gateway.expect('GET', '/iam/api/accounts/me', () => oldResponse.promise);
  const oldRead = iamSessionApi.getMyProfile();
  const rejected = expect(oldRead).rejects.toMatchObject({ category: 'unauthorized' });
  accountReplies(gateway, true);
  await act(async () => {
    await current.establish({ ...tokenPair('new'), sessionId: 'session-new' });
    oldResponse.resolve(json({ code: 'UNAUTHORIZED' }, 401));
    await rejected;
  });
  expect(current.getSnapshot().status).toBe('authenticated');
  expect(current.getAccessToken()).toBe('access-new');
  expect(localStorage.getItem('bizconnect.iam.session')).toContain('refresh-new');
  expect(gateway.requests.filter((r) => r.target === '/iam/api/auth/refresh')).toHaveLength(0);
});
