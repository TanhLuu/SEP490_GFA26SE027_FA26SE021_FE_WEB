import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { browserDevice } from '@/features/auth/model/browserDevice';

it('keeps one random browser identifier across logins and sends only IAM device fields', () => {
  const store = createMemoryStore();
  const agent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36 Edg/130.0';
  const first = browserDevice(store, agent);
  expect(browserDevice(store, agent)).toEqual(first);
  expect(first).toEqual({
    identifier: expect.stringMatching(/^[0-9a-f-]{36}$/),
    name: 'Edge · Windows',
    browser: 'Edge',
    platform: 'Windows',
  });
  expect(store.get('bizconnect.iam.browser-device')).toBe(first.identifier);
});
it('retains a volatile identifier when browser storage is unavailable', () => {
  const store = { get: () => null, set: () => undefined, remove: () => undefined };
  expect(browserDevice(store, '').identifier).toBe(browserDevice(store, '').identifier);
});
