import { expect, test, vi } from 'vitest';
import { directoryApi } from '@/features/directory/api/directoryApi';
import { createNameResolver, type NameScope } from '@/features/directory/model/displayNames';

const scope: NameScope = {
  accountId: 'sa-one',
  accountName: 'SA',
  scopeType: 'PLATFORM',
  scopeId: null,
};
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;

test('coalesces distinct names and duplicate consumers into a single bounded request', async () => {
  const batch = vi
    .spyOn(directoryApi, 'companyNames')
    .mockImplementation(async (ids) =>
      ids.map((companyId) => ({ companyId, displayName: `Company ${companyId}` })),
    );
  const resolve = createNameResolver(scope);
  const ids = Array.from({ length: 20 }, (_, n) => id(n + 1));
  const names = await Promise.all(
    [...ids, id(1)].map((companyId) => resolve('company', companyId)),
  );

  expect(batch).toHaveBeenCalledExactlyOnceWith(ids);
  expect(names[0]).toBe(names[20]);
  expect(await resolve('company', id(1))).toBe(names[0]);
  expect(batch).toHaveBeenCalledTimes(1);
});

test('splits a large render into requests of at most 100 IDs', async () => {
  const batch = vi.spyOn(directoryApi, 'companyNames').mockResolvedValue([]);
  const resolve = createNameResolver(scope);
  await Promise.all(Array.from({ length: 205 }, (_, n) => resolve('company', id(n + 1))));

  expect(batch.mock.calls.map(([ids]) => ids.length)).toEqual([100, 100, 5]);
});

test('a failed batch can retry without retaining a poisoned promise', async () => {
  const batch = vi
    .spyOn(directoryApi, 'companyNames')
    .mockRejectedValueOnce(new Error('Temporary network failure'))
    .mockResolvedValue([{ companyId: id(1), displayName: 'Recovered company' }]);
  const resolve = createNameResolver(scope);

  expect(await resolve('company', id(1))).toBeNull();
  expect(await resolve('company', id(1))).toBe('Recovered company');
  expect(batch).toHaveBeenCalledTimes(2);
});

test('does not share name caches between account/scope resolvers', async () => {
  const batch = vi
    .spyOn(directoryApi, 'companyNames')
    .mockResolvedValueOnce([{ companyId: id(1), displayName: 'First account name' }])
    .mockResolvedValueOnce([{ companyId: id(1), displayName: 'Second account name' }]);
  const first = createNameResolver(scope);
  const second = createNameResolver({ ...scope, accountId: 'sa-two' });

  expect(await first('company', id(1))).toBe('First account name');
  expect(await second('company', id(1))).toBe('Second account name');
  expect(batch).toHaveBeenCalledTimes(2);
});

test('omitted/unverified companies keep the existing unnamed fallback', async () => {
  vi.spyOn(directoryApi, 'companyNames').mockResolvedValue([]);
  expect(await createNameResolver(scope)('company', id(1))).toBeNull();
});

test('association names still use the membership directory, never the SA lookup', async () => {
  const batch = vi.spyOn(directoryApi, 'companyNames');
  vi.spyOn(directoryApi, 'memberships').mockResolvedValue({
    items: [{ companyId: id(1), companyName: 'Member company' }],
    total: 1,
  });
  const resolve = createNameResolver({ ...scope, scopeType: 'TENANT', scopeId: id(2) });

  expect(await resolve('company', id(1))).toBe('Member company');
  expect(batch).not.toHaveBeenCalled();
});
