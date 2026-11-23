import { expect, test, vi } from 'vitest';
import { directoryApi } from '@/features/directory/api/directoryApi';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', async (original) => ({
  ...(await original<typeof import('@/core/api')>()),
  apiRequest: mocks.request,
}));

test('name lookup uses authenticated GET with repeated IDs, without a cache-invalidating POST', async () => {
  mocks.request.mockResolvedValue([]);
  const ids = ['00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'];
  await directoryApi.companyNames(ids);

  expect(mocks.request).toHaveBeenCalledTimes(1);
  const [path, options] = mocks.request.mock.calls[0] ?? [];
  const url = new URL(String(path), 'https://app.example.test');
  expect(url.pathname).toBe('/company-membership/api/admin/companies/names');
  expect(url.searchParams.getAll('companyIds')).toEqual(ids);
  expect(options).toMatchObject({ authenticated: true });
  expect(options.method).toBeUndefined();
  expect(options.body).toBeUndefined();
});

test('tenant names use the name-only Platform endpoint with repeated IDs', async () => {
  mocks.request.mockResolvedValue([]);
  const ids = ['00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'];
  await directoryApi.tenantNames(ids);
  const [path, options] = mocks.request.mock.calls[0] ?? [];
  const url = new URL(String(path), 'https://app.example.test');
  expect(url.pathname).toBe('/platform-tenant/api/admin/tenants/names');
  expect(url.searchParams.getAll('tenantIds')).toEqual(ids);
  expect(options).toMatchObject({ authenticated: true });
  expect(options.method).toBeUndefined();
  expect(options.body).toBeUndefined();
});
