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

test('invoice names are batched, deduplicated and bounded to 100 IDs', async () => {
  const batch = vi
    .spyOn(directoryApi, 'tenantNames')
    .mockImplementation(async (ids) =>
      ids.map((tenantId) => ({ tenantId, displayName: `Association ${tenantId}` })),
    );
  const resolve = createNameResolver(scope);
  const names = await Promise.all([
    ...Array.from({ length: 205 }, (_, n) => resolve('tenant', id(n + 1))),
    resolve('tenant', id(1)),
  ]);
  expect(batch.mock.calls.map(([ids]) => ids.length)).toEqual([100, 100, 5]);
  expect(names[0]).toBe(names[205]);
  expect(await resolve('tenant', id(1))).toBe(names[0]);
  expect(batch).toHaveBeenCalledTimes(3);
});

test('failed batches retry, missing names fall back and caches belong to the account', async () => {
  const batch = vi
    .spyOn(directoryApi, 'tenantNames')
    .mockRejectedValueOnce(new Error('Temporary failure'))
    .mockResolvedValueOnce([{ tenantId: id(1), displayName: 'Recovered name' }])
    .mockResolvedValueOnce([]);
  const resolve = createNameResolver(scope);
  expect(await resolve('tenant', id(1))).toBeNull();
  expect(await resolve('tenant', id(1))).toBe('Recovered name');
  expect(await createNameResolver({ ...scope, accountId: 'sa-two' })('tenant', id(1))).toBeNull();
  expect(batch).toHaveBeenCalledTimes(3);
});

test('AA still reads its own profile instead of the SA batch endpoint', async () => {
  const batch = vi.spyOn(directoryApi, 'tenantNames');
  vi.spyOn(directoryApi, 'ownTenantProfile').mockResolvedValue({ displayName: 'Own association' });
  const resolve = createNameResolver({ ...scope, scopeType: 'TENANT', scopeId: id(1) });
  expect(await resolve('tenant', id(1))).toBe('Own association');
  expect(batch).not.toHaveBeenCalled();
});
