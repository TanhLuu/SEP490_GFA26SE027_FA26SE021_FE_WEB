import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  platformTenantPath: (path: string) => '/platform-tenant' + path,
}));

import { parseBaseDomains } from '@/app/config/env';
import { subdomainOf, tenantHomeHref, TenantSiteProvider, useTenantSite } from '@/core/tenantSite';

afterEach(() => mock.request.mockReset());

function Probe() {
  const state = useTenantSite();
  return <p>{state.status === 'resolved' ? state.site.displayName : state.status}</p>;
}

describe('association portals', () => {
  it('returns the signed-in association home on the current configured base, scheme and port', () => {
    const local = new URL('http://localhost:5173/association');
    expect(tenantHomeHref('hoabinh', ['localhost'], local)).toBe('http://hoabinh.localhost:5173/');
    expect(tenantHomeHref('hoabinh', ['localhost'], new URL('http://hoabinh.localhost:5173'))).toBe(
      '/',
    );
    expect(tenantHomeHref('hoabinh', ['localhost'], new URL('http://other.localhost:5173'))).toBe(
      'http://hoabinh.localhost:5173/',
    );
    expect(
      tenantHomeHref(
        'hoabinh',
        ['localhost', 'bizconnect.vn'],
        new URL('https://other.bizconnect.vn'),
      ),
    ).toBe('https://hoabinh.bizconnect.vn/');
  });

  it('uses the general home for a missing or invalid portal label and respects disabled portals', () => {
    const location = new URL('https://other.bizconnect.vn/association');
    for (const label of [null, undefined, '', '//evil.example', 'bad.label']) {
      expect(tenantHomeHref(label, ['bizconnect.vn'], location)).toBe('https://bizconnect.vn/');
    }
    expect(tenantHomeHref('hoabinh', [], location)).toBe('/');
  });

  it('parses configured base domains', () => {
    expect(parseBaseDomains(' Localhost, .bizconnect.vn. ,, ')).toEqual([
      'localhost',
      'bizconnect.vn',
    ]);
    expect(parseBaseDomains(undefined)).toEqual([]);
  });

  it('takes exactly one valid label in front of a configured base domain', () => {
    const bases = ['localhost', 'bizconnect.vn'];
    expect(subdomainOf('hoabinh.localhost', bases)).toBe('hoabinh');
    expect(subdomainOf('HCM-Tech.BizConnect.vn.', bases)).toBe('hcm-tech');
    for (const host of [
      'localhost',
      'bizconnect.vn',
      'a.b.bizconnect.vn',
      'ab.localhost',
      '-bad.localhost',
      'hoabinh.example.com',
    ])
      expect(subdomainOf(host, bases), host).toBeNull();
    expect(subdomainOf('hoabinh.localhost', [])).toBeNull();
  });

  it('resolves the portal association anonymously, or reports an unknown portal', async () => {
    mock.request.mockResolvedValueOnce({
      tenantId: '22222222-2222-4222-8222-222222222222',
      subdomain: 'hoabinh',
      displayName: 'Hiệp hội Hòa Bình',
      shortName: 'HB',
      primaryColor: null,
      secondaryColor: null,
    });
    const view = render(
      <TenantSiteProvider hostname="hoabinh.localhost" baseDomains={['localhost']}>
        <Probe />
      </TenantSiteProvider>,
    );
    expect(await screen.findByText('Hiệp hội Hòa Bình')).toBeInTheDocument();
    expect(mock.request).toHaveBeenCalledWith(
      '/platform-tenant/api/public/tenant-sites/hoabinh',
      expect.not.objectContaining({ authenticated: true }),
    );
    view.unmount();
    mock.request.mockRejectedValueOnce(new Error('404'));
    render(
      <TenantSiteProvider hostname="ghost.localhost" baseDomains={['localhost']}>
        <Probe />
      </TenantSiteProvider>,
    );
    expect(await screen.findByText('unknown')).toBeInTheDocument();
  });

  it('does not call Platform on the general host', () => {
    render(
      <TenantSiteProvider hostname="localhost" baseDomains={['localhost']}>
        <Probe />
      </TenantSiteProvider>,
    );
    expect(screen.getByText('none')).toBeInTheDocument();
    expect(mock.request).not.toHaveBeenCalled();
  });
});
