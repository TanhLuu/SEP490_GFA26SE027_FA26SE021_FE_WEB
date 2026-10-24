import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';

const TENANTS = 'GET /platform-tenant/api/admin/tenants';

function start(fail = false) {
  let unavailable = fail;
  const server = installIamServer({
    ...signedInHandlers({ roles: ['SUPER_ADMIN'] }),
    [TENANTS]: (request) =>
      unavailable
        ? { status: 503, body: { status: 503, title: 'Unavailable' } }
        : {
            status: 200,
            body: {
              items: [],
              page: 1,
              pageSize: 1,
              totalCount: request.query.get('status') === 'PROVISIONING' ? 3 : 0,
              totalPages: 0,
            },
          },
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
  it('collapses and restores desktop navigation without calling logout or changing requests', async () => {
    const { user, server } = start();
    await screen.findByText('3');
    const sidebar = screen.getByRole('complementary', { name: 'Thanh bên Quản trị nền tảng' });
    const financeToggle = within(sidebar).getByRole('button', { name: 'Mở rộng Tài chính' });
    await user.click(financeToggle);
    expect(financeToggle).toHaveAttribute('aria-expanded', 'true');
    const requestsBefore = server.requests.length;

    await user.click(within(sidebar).getByRole('button', { name: 'Thu gọn thanh bên' }));
    expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    expect(within(sidebar).getByRole('link', { name: 'Tổng quan' })).toHaveAttribute(
      'title',
      'Tổng quan',
    );
    const expand = within(sidebar).getByRole('button', { name: 'Mở rộng thanh bên' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    expect(expand).toHaveAttribute('aria-controls', sidebar.id);
    expect(within(sidebar).getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();

    expand.focus();
    await user.keyboard('{Enter}');
    expect(sidebar).not.toHaveAttribute('data-collapsed');
    expect(financeToggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(sidebar).getByRole('button', { name: 'Thu gọn thanh bên' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(server.requests).toHaveLength(requestsBefore);
    expect(server.callsTo('POST /iam/api/auth/logout')).toHaveLength(0);
  });

  it('labels the existing provisioning count accurately and filters shortcuts without more API calls', async () => {
    const { user, server } = start();
    expect(await screen.findByRole('heading', { name: 'Tổng quan nền tảng' })).toBeInTheDocument();
    expect(await screen.findByText('3')).toBeInTheDocument();
    expect(screen.getByText('Hiệp hội đang khởi tạo')).toBeInTheDocument();
    expect(screen.queryByText(/Hoạt động ổn định|99\.9%/)).not.toBeInTheDocument();
    const request = server.callsTo(TENANTS)[0];
    expect(request?.query.get('status')).toBe('PROVISIONING');
    expect(request?.query.get('pageSize')).toBe('1');
    const callsBefore = server.callsTo(TENANTS).length;
    await user.click(screen.getByRole('button', { name: 'Gói & tài chính' }));
    expect(screen.getByRole('button', { name: 'Gói & tài chính' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('heading', { name: 'Vận hành' })).not.toBeInTheDocument();
    expect(server.callsTo(TENANTS)).toHaveLength(callsBefore);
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
    expect(await screen.findByText('3')).toBeInTheDocument();
    expect(server.callsTo(TENANTS)).toHaveLength(2);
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
