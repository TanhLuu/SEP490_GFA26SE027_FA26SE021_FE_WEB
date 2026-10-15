import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  platformTenantPath: (path: string) => '/platform-tenant' + path,
}));

import { parseBaseDomains } from '@/app/config/env';
import { subdomainOf, TenantSiteProvider, useTenantSite } from '@/core/tenantSite';

afterEach(() => mock.request.mockReset());

function Probe() {
  const state = useTenantSite();
  return <p>{state.status === 'resolved' ? state.site.displayName : state.status}</p>;
}

describe('association portals', () => {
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
