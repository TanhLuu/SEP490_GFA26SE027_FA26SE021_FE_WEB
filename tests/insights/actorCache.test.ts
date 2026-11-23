import { expect, test, vi } from 'vitest';
import { readAuditActorNames, type AuditActorCache } from '@/features/insights/api/auditActorsApi';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', async (original) => ({
  ...(await original<typeof import('@/core/api')>()),
  apiRequest: mocks.request,
}));

test('repeated pages reuse successful names only within the supplied scope and TTL', async () => {
  const cache: AuditActorCache = new Map();
  const signal = new AbortController().signal;
  mocks.request.mockResolvedValue({ account: { accountId: 'actor', displayName: 'Name' } });
  await readAuditActorNames(['actor', 'actor'], signal, cache);
  expect(await readAuditActorNames(['actor'], signal, cache)).toEqual({
    actor: { displayName: 'Name', status: 'FOUND' },
  });
  expect(mocks.request).toHaveBeenCalledTimes(1);
  await readAuditActorNames(['actor'], signal, new Map());
  expect(mocks.request).toHaveBeenCalledTimes(2);
  const cached = cache.get('actor');
  if (!cached) throw new Error('Expected a cached successful name');
  cached.expiresAt = Date.now() - 1;
  await readAuditActorNames(['actor'], signal, cache);
  expect(mocks.request).toHaveBeenCalledTimes(3);
});

test('authorization/network failures are not retained in the name cache', async () => {
  const cache: AuditActorCache = new Map();
  const signal = new AbortController().signal;
  mocks.request
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValue({ account: { accountId: 'actor', displayName: 'Recovered' } });
  expect((await readAuditActorNames(['actor'], signal, cache)).actor).toMatchObject({
    status: 'UNAVAILABLE',
  });
  expect((await readAuditActorNames(['actor'], signal, cache)).actor).toMatchObject({
    displayName: 'Recovered',
  });
  expect(mocks.request).toHaveBeenCalledTimes(2);
});
