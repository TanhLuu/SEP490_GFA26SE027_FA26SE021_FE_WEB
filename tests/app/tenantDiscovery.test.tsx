import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { createMemoryStore } from '@/core/storage';

const tenant = '22222222-2222-4222-8222-222222222222';
function setup(custom = false) {
  const server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/tenant-access': () => ({
      status: 200,
      body: {
        scopeType: 'TENANT',
        scopeId: tenant,
        roles: [
          {
            code: custom ? 'EVENT_READER' : 'ASSOCIATION_ADMIN',
            type: custom ? 'CUSTOM' : 'SYSTEM',
          },
        ],
        permissions: custom
          ? ['COMMUNITY_EVENT_READ']
          : ['TENANT_FEATURE_READ', 'TENANT_SUBSCRIPTION_READ'],
        mfaVerified: true,
      },
    }),
  });
  return server;
}
describe('Live self-only tenant discovery', () => {
  it('restores AA scope across a fresh session on reload, ignoring a tampered tenant cache', async () => {
    const server = setup();
    const storage = createMemoryStore();
    persistedSession(storage);
    storage.set('tenantId', '33333333-3333-4333-8333-333333333333');
    const first = renderApp('/app', { storage });
    expect(await screen.findByRole('heading', { name: 'Không gian hiệp hội' })).toBeInTheDocument();
    expect(first.session.getSnapshot().accessContext).toMatchObject({
      role: 'ASSOCIATION_ADMIN',
      scopeId: tenant,
    });
    const shortcuts = within(screen.getByRole('region', { name: 'Công việc thường dùng' }));
    expect(shortcuts.getByRole('link', { name: /Quản lý hội viên/ })).toHaveAttribute(
      'href',
      '/association/memberships',
    );
    expect(shortcuts.getByRole('link', { name: /Báo cáo hoạt động/ })).toHaveAttribute(
      'href',
      '/association/insights',
    );
    first.unmount();
    const reload = renderApp('/association', { storage });
    expect(await screen.findByRole('heading', { name: 'Không gian hiệp hội' })).toBeInTheDocument();
    expect(reload.session.getSnapshot().accessContext).toMatchObject({ scopeId: tenant });
    expect(server.callsTo('GET /iam/api/accounts/me/tenant-access')).toHaveLength(2);
  });
  it('routes CUSTOM tenant staff without adding a SYSTEM role and hides ungranted sections', async () => {
    setup(true);
    const storage = createMemoryStore();
    persistedSession(storage);
    const app = renderApp('/app', { storage });
    expect(await screen.findByRole('heading', { name: 'Không gian hiệp hội' })).toBeInTheDocument();
    expect(app.router.state.location.pathname).toBe('/association');
    expect(screen.getByRole('link', { name: 'Cộng đồng' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Biểu quyết' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Hội viên' })).not.toBeInTheDocument();
    const shortcuts = within(screen.getByRole('region', { name: 'Công việc thường dùng' }));
    expect(shortcuts.getByRole('link', { name: /Sự kiện/ })).toBeInTheDocument();
    expect(shortcuts.queryByRole('link', { name: /Quản lý hội viên/ })).not.toBeInTheDocument();
    expect(shortcuts.queryByRole('link', { name: /Báo cáo hoạt động/ })).not.toBeInTheDocument();
    expect(app.session.getSnapshot().accessContext).toMatchObject({
      role: 'CUSTOM',
      scopeId: tenant,
    });
  });
  it('denies a direct URL for an ungranted staff capability without querying its service', async () => {
    const server = setup(true);
    const storage = createMemoryStore();
    persistedSession(storage);
    renderApp('/association/trade/introductions', { storage });
    expect(
      await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập trang này.' }),
    ).toBeInTheDocument();
    expect(server.requests.filter((r) => r.path.startsWith('/b2b-networking/'))).toHaveLength(0);
  });
  it('keeps a revoked/unassigned account outside the Association surface', async () => {
    const server = setup();
    server.on('GET /iam/api/accounts/me/tenant-access', () => ({ status: 204 }));
    const storage = createMemoryStore();
    persistedSession(storage);
    const app = renderApp('/association', { storage });
    expect(await screen.findByRole('heading', { name: 'Tài khoản của tôi' })).toBeInTheDocument();
    expect(app.router.state.location.pathname).toBe('/account');
    expect(screen.queryByRole('heading', { name: 'Không gian hiệp hội' })).not.toBeInTheDocument();
    expect(server.requests.filter((r) => r.path.startsWith('/platform-tenant/'))).toHaveLength(0);
  });
});
