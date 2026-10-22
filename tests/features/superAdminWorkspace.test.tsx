import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';

const TENANTS = 'GET /platform-tenant/api/admin/tenants';
const OVERVIEW = 'GET /platform-tenant/api/admin/platform/overview';

function start(fail = false) {
  let unavailable = fail;
  const server = installIamServer({
    ...signedInHandlers({ roles: ['SUPER_ADMIN'] }),
    [OVERVIEW]: () =>
      unavailable
        ? { status: 503, body: { status: 503, title: 'Unavailable' } }
        : {
            status: 200,
            body: {
              generatedAt: '2035-04-01T00:00:00Z',
              totalTenants: 12,
              activeTenants: 9,
              expiringWithin30Days: 2,
              provisioningTenants: 3,
              statusCounts: [
                { status: 'ACTIVE', count: 9 },
                { status: 'PROVISIONING', count: 3 },
              ],
            },
          },
    [TENANTS]: () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 },
    }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  const view = renderApp('/admin', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'SUPER_ADMIN',
      scopeType: 'PLATFORM',
      scopeId: null,
    },
  });
  return {
    ...view,
    server,
    recover: () => {
      unavailable = false;
    },
  };
}

describe('Super Admin workspace presentation', () => {
  it('labels the existing provisioning count accurately and filters shortcuts without more API calls', async () => {
    const { user, server } = start();
    expect(await screen.findByRole('heading', { name: 'Tổng quan nền tảng' })).toBeInTheDocument();
    expect(await screen.findByText('12')).toBeInTheDocument();
    const provisioningMetric = screen.getByText('Đang khởi tạo', { selector: 'dt' }).parentElement;
    if (!provisioningMetric) throw new Error('Thiếu thẻ số liệu khởi tạo hiệp hội.');
    expect(within(provisioningMetric).getByText('3')).toBeInTheDocument();
    expect(screen.queryByText(/Hoạt động ổn định|99\.9%/)).not.toBeInTheDocument();
    const request = server.callsTo(TENANTS)[0];
    expect(request?.query.get('status')).toBeNull();
    expect(request?.query.get('pageSize')).toBe('20');
    const callsBefore = server.callsTo(TENANTS).length;
    await user.click(screen.getByRole('button', { name: 'Gói & tài chính' }));
    expect(screen.getByRole('button', { name: 'Gói & tài chính' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('heading', { name: 'Vận hành' })).not.toBeInTheDocument();
    expect(server.callsTo(TENANTS)).toHaveLength(callsBefore);
    expect(server.callsTo(OVERVIEW)).toHaveLength(1);
    expect(
      server.requests.filter((r) => r.method !== 'GET' && !r.path.endsWith('/auth/refresh')),
    ).toHaveLength(0);
  });

  it('keeps navigation usable when the overview fails and allows a read-only retry', async () => {
    const { user, server, recover } = start(true);
    expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quản lý hiệp hội' })).toHaveAttribute(
      'href',
      '/admin/tenants',
    );
    recover();
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('12')).toBeInTheDocument();
    expect(server.callsTo(OVERVIEW)).toHaveLength(2);
    expect(server.callsTo(TENANTS)).toHaveLength(1);
  });

  it('closes the mobile drawer after navigating to the unchanged association list route', async () => {
    const { user, router } = start();
    await screen.findByRole('heading', { name: 'Tổng quan nền tảng' });
    await user.click(screen.getByRole('button', { name: 'Mở menu' }));
    const menu = screen.getByRole('complementary', { name: 'Menu Quản trị nền tảng' });
    await user.click(within(menu).getByRole('link', { name: 'Hiệp hội' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tenants'));
    expect(await screen.findByRole('heading', { name: 'Quản lý Hiệp hội' })).toBeInTheDocument();
    expect(
      screen.queryByRole('complementary', { name: 'Menu Quản trị nền tảng' }),
    ).not.toBeInTheDocument();
  });
});
