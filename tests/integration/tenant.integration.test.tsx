import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { TenantSiteProvider, useTenantSite } from '@/core/tenantSite';
import { HttpGateway, deferred, json } from './httpGateway';

let gateway: HttpGateway;
beforeEach(() => {
  gateway = new HttpGateway();
});
afterEach(() => {
  gateway.assertDone();
  vi.unstubAllGlobals();
});
const site = (name: string) => ({
  tenantId: `tenant-${name}`,
  subdomain: name,
  displayName: name,
  shortName: null,
  primaryColor: null,
  secondaryColor: null,
});
function Portal() {
  const state = useTenantSite();
  return <p>{state.status === 'resolved' ? state.site.displayName : state.status}</p>;
}
const view = (host: string) => (
  <TenantSiteProvider hostname={`${host}.localhost`} baseDomains={['localhost']}>
    <Portal />
  </TenantSiteProvider>
);

test('WEB-INT-TENANT-001 changing hosts hides the old identity while HTTP resolves the next portal', async () => {
  gateway.reply('GET', '/platform-tenant/api/public/tenant-sites/alpha', site('alpha'));
  const beta = deferred<Response>();
  gateway.expect('GET', '/platform-tenant/api/public/tenant-sites/beta', () => beta.promise);
  const root = render(view('alpha'));
  await screen.findByText('alpha');
  root.rerender(view('beta'));
  expect(screen.queryByText('alpha')).toBeNull();
  expect(screen.getByText('loading')).toBeVisible();
  await act(async () => {
    beta.resolve(json(site('beta')));
  });
  expect(await screen.findByText('beta')).toBeVisible();
  expect(gateway.requests.every((r) => !r.headers.has('Authorization'))).toBe(true);
});

test('WEB-INT-TENANT-002 a failed next portal cannot reuse the previous tenant identity', async () => {
  gateway.reply('GET', '/platform-tenant/api/public/tenant-sites/alpha', site('alpha'));
  gateway.reply(
    'GET',
    '/platform-tenant/api/public/tenant-sites/beta',
    { code: 'TENANT_NOT_ACTIVE' },
    403,
  );
  const root = render(view('alpha'));
  await screen.findByText('alpha');
  root.rerender(view('beta'));
  expect(await screen.findByText('unknown')).toBeVisible();
  expect(screen.queryByText('alpha')).toBeNull();
});
