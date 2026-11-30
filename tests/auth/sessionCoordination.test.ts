import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AuthSession, createAuthSession, currentSessionId } from '@/core/auth';
import { createAuthTabCoordinator } from '@/core/auth/authTabCoordinator';
import { iamSessionApi } from '@/core/auth/iamSessionApi';
import { PERSISTED_SESSION_KEY, TokenStore } from '@/core/auth/tokenStore';
import { authSessionStore } from '@/core/storage';
import { registerAuthBridge } from '@/core/api';
import { AppError } from '@/core/errors';
import { stopAllHubs } from '@/core/realtime';
import type { AccessContext, TokenPairDto } from '@/core/auth';
import { deferred } from '../integration/httpGateway';
import { installSessionLocks, profile, tokenPair } from '../integration/sessionFixtures';

vi.mock('@/core/realtime', () => ({ stopAllHubs: vi.fn(async () => {}) }));

const subscriptions: (() => void)[] = [];
beforeEach(() => installSessionLocks());
afterEach(() => {
  subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
  registerAuthBridge(null);
  vi.unstubAllGlobals();
});

function tab(role: 'ASSOCIATION_ADMIN' | 'SUPER_ADMIN' = 'ASSOCIATION_ADMIN') {
  const api = {
    ...iamSessionApi,
    getMyProfile: vi.fn(async () => profile),
    refresh: vi.fn<(refreshToken: string) => Promise<TokenPairDto>>(async () => tokenPair('b')),
    logout: vi.fn(async () => {}),
    logoutAll: vi.fn(async () => {}),
  };
  const context: AccessContext = {
    status: 'resolved',
    role,
    scopeType: role === 'SUPER_ADMIN' ? 'PLATFORM' : 'TENANT',
    scopeId: role === 'SUPER_ADMIN' ? null : 'tenant-a',
  };
  const resolve = vi.fn(async () => context);
  const store = new TokenStore(authSessionStore);
  const session = new AuthSession(store, api, resolve, createAuthTabCoordinator());
  return { session, api, resolve, store };
}

function storageChanged(key: string | null = PERSISTED_SESSION_KEY) {
  window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage }));
}

function expectNoStoredAccessToken() {
  for (const storage of [localStorage, sessionStorage]) {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key !== null) expect(storage.getItem(key)).not.toContain('access-');
    }
  }
}

test.each(['ASSOCIATION_ADMIN', 'SUPER_ADMIN'] as const)(
  '%s restores a fresh tab using the shared refresh token, with access tokens only in RAM',
  async (role) => {
    const first = tab(role);
    await first.session.establish(tokenPair());
    const next = tab(role);
    expect(next.session.getAccessToken()).toBeNull();
    await next.session.bootstrap();
    expect(next.api.refresh).toHaveBeenCalledWith('refresh-a');
    expect(next.session.getSnapshot().accessContext).toMatchObject({ role });
    expect(next.session.getAccessToken()).toBe('access-b');
    expect(first.session.getAccessToken()).toBe('access-a');
    expect(JSON.parse(localStorage.getItem(PERSISTED_SESSION_KEY) ?? 'null')).toEqual({
      refreshToken: 'refresh-b',
      refreshTokenExpiresAt: expect.any(String),
      sessionId: 'session-a',
    });
    expect(currentSessionId()).toBe('session-a');
    expectNoStoredAccessToken();
  },
);

test('two tabs rotate in order and the second reads the newest token inside the lock', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  const next = tab();
  const response = deferred<TokenPairDto>();
  first.api.refresh.mockImplementationOnce(() => response.promise);
  next.api.refresh.mockImplementationOnce(async (token) => {
    expect(token).toBe('refresh-b');
    return tokenPair('c');
  });
  const rotating = first.session.refreshAccessToken();
  const restoring = next.session.bootstrap();
  await vi.waitFor(() => expect(first.api.refresh).toHaveBeenCalledTimes(1));
  expect(next.api.refresh).not.toHaveBeenCalled();
  response.resolve(tokenPair('b'));
  await Promise.all([rotating, restoring]);
  expect(first.session.getAccessToken()).toBe('access-b');
  expect(next.session.getAccessToken()).toBe('access-c');
  expect(next.store.getRefreshToken()).toBe('refresh-c');
  expectNoStoredAccessToken();
});

test('same-tab callers still share one refresh promise', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  const a = first.session.refreshAccessToken();
  const b = first.session.refreshAccessToken();
  expect(a).toBe(b);
  await Promise.all([a, b]);
  expect(first.api.refresh).toHaveBeenCalledTimes(1);
});

test('signing out clears the other tab and stops realtime without broadcasting access tokens', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  const next = tab();
  await next.session.bootstrap();
  subscriptions.push(first.session.synchronizeTabs(), next.session.synchronizeTabs());
  await first.session.logout();
  storageChanged();
  expect(next.session.getSnapshot().status).toBe('unauthenticated');
  expect(first.session.getAccessToken()).toBeNull();
  expect(next.session.getAccessToken()).toBeNull();
  expect(localStorage.getItem(PERSISTED_SESSION_KEY)).toBeNull();
  expect(stopAllHubs).toHaveBeenCalled();
});

test.each(['logout', 'security change'])(
  'an in-flight refresh cannot resurrect the session after %s',
  async (action) => {
    const first = tab();
    await first.session.establish(tokenPair());
    const response = deferred<TokenPairDto>();
    first.api.refresh.mockImplementationOnce(() => response.promise);
    const rotating = first.session.refreshAccessToken();
    await vi.waitFor(() => expect(first.api.refresh).toHaveBeenCalledTimes(1));
    const signOut =
      action === 'logout' ? first.session.logout() : first.session.endAfterSecurityChange();
    expect(first.session.getSnapshot().status).toBe('unauthenticated');
    expect(first.session.getAccessToken()).toBeNull();
    response.resolve(tokenPair('late'));
    await Promise.all([rotating, signOut]);
    await vi.waitFor(() => expect(localStorage.getItem(PERSISTED_SESSION_KEY)).toBeNull());
    expect(first.session.getSnapshot().status).toBe('unauthenticated');
    expect(first.session.getAccessToken()).toBeNull();
  },
);

test('a new sign-in survives a response from the previous refresh', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  const response = deferred<TokenPairDto>();
  first.api.refresh.mockImplementationOnce(() => response.promise);
  const rotating = first.session.refreshAccessToken();
  await vi.waitFor(() => expect(first.api.refresh).toHaveBeenCalledTimes(1));
  const newPair = { ...tokenPair('new'), sessionId: 'session-new' };
  const signingIn = first.session.establish(newPair);
  response.resolve(tokenPair('old'));
  await Promise.all([rotating, signingIn]);
  expect(first.session.getAccessToken()).toBe('access-new');
  expect(first.store.getRefreshToken()).toBe('refresh-new');
  expect(currentSessionId()).toBe('session-new');
});

test('a late profile response cannot overwrite the newly signed-in account', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  const oldProfile = deferred<typeof profile>();
  first.api.getMyProfile.mockImplementationOnce(() => oldProfile.promise);
  const restoring = first.session.bootstrap();
  first.api.getMyProfile.mockResolvedValueOnce({ ...profile, accountId: 'new-account' });
  await first.session.establish({ ...tokenPair('new'), sessionId: 'session-new' });
  oldProfile.resolve(profile);
  await restoring;
  expect(first.session.getSnapshot().account?.id).toBe('new-account');
  expect(first.session.getAccessToken()).toBe('access-new');
});

test('storage events and focus restore a changed identity using live IAM authority', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  subscriptions.push(first.session.synchronizeTabs());
  const other = tab('SUPER_ADMIN');
  await other.session.establish({ ...tokenPair('other'), sessionId: 'session-other' });
  first.api.refresh.mockResolvedValueOnce({ ...tokenPair('restored'), sessionId: 'session-other' });
  first.api.getMyProfile.mockResolvedValueOnce({ ...profile, accountId: 'other-account' });
  first.resolve.mockResolvedValueOnce({
    status: 'resolved',
    role: 'SUPER_ADMIN',
    scopeType: 'PLATFORM',
    scopeId: null,
  });
  storageChanged();
  await vi.waitFor(() => expect(first.session.getSnapshot().status).toBe('authenticated'));
  expect(first.session.getAccessToken()).toBe('access-restored');
  expect(first.session.getSnapshot().account?.id).toBe('other-account');
  expect(first.session.getSnapshot().accessContext).toMatchObject({ role: 'SUPER_ADMIN' });
  authSessionStore.remove(PERSISTED_SESSION_KEY);
  window.dispatchEvent(new Event('focus'));
  expect(first.session.getSnapshot().status).toBe('unauthenticated');
});

test('session removal is honored even before its storage event arrives', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  authSessionStore.remove(PERSISTED_SESSION_KEY);
  expect(first.session.getAccessToken()).toBeNull();
  expect(first.session.getSnapshot().status).toBe('unauthenticated');
});

test('transient refresh failure preserves the shared refresh token for a retry', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  first.api.refresh.mockRejectedValueOnce(new Error('Offline'));
  await expect(first.session.refreshAccessToken()).rejects.toThrow('Offline');
  expect(first.store.getRefreshToken()).toBe('refresh-a');
  await first.session.refreshAccessToken();
  expect(first.store.getRefreshToken()).toBe('refresh-b');
});

test('rejected refresh removes the session from every listening tab', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  const next = tab();
  subscriptions.push(next.session.synchronizeTabs());
  first.api.refresh.mockRejectedValueOnce(new AppError({ category: 'unauthorized', status: 401 }));
  expect(await first.session.refreshAccessToken()).toBeNull();
  storageChanged();
  expect(next.session.getSnapshot().status).toBe('unauthenticated');
  expect(localStorage.getItem(PERSISTED_SESSION_KEY)).toBeNull();
});

test('provider cleanup detaches the shared-session listeners', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  const unsubscribe = first.session.synchronizeTabs();
  unsubscribe();
  authSessionStore.remove(PERSISTED_SESSION_KEY);
  storageChanged();
  expect(first.session.getSnapshot().status).toBe('authenticated');
});

test('legacy tab tokens are discarded rather than copied into shared storage', () => {
  sessionStorage.setItem(PERSISTED_SESSION_KEY, JSON.stringify({ refreshToken: 'stale' }));
  createAuthSession();
  expect(sessionStorage.getItem(PERSISTED_SESSION_KEY)).toBeNull();
  expect(localStorage.getItem(PERSISTED_SESSION_KEY)).toBeNull();
});

test('without Web Locks no unlocked refresh request is made', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  vi.stubGlobal('navigator', Object.create(navigator, { locks: { value: undefined } }));
  await expect(first.session.refreshAccessToken()).rejects.toThrow('Web Locks');
  expect(first.api.refresh).not.toHaveBeenCalled();
});

test('unavailable shared storage rejects sign-in instead of leaving a half-created session', () => {
  const store = new TokenStore({ get: () => null, set: () => {}, remove: () => {} });
  expect(() => store.setPair(tokenPair())).toThrow('Session storage is unavailable');
  expect(store.getAccessToken()).toBeNull();
});

test('a late profile update cannot replace the current account', async () => {
  const first = tab();
  await first.session.establish(tokenPair());
  first.session.updateAccount({ ...profile, accountId: 'old-account' });
  expect(first.session.getSnapshot().account?.id).toBe(profile.accountId);
});
