import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';

function heroRegion() {
  return screen.getByRole('region', { name: /Kết nối doanh nghiệp/ });
}

describe('Public landing page', () => {
  it('introduces BizConnect at / and leads anonymous visitors to registration', async () => {
    installIamServer();
    const { user, router } = renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: /Kết nối doanh nghiệp/ }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('heading', { name: 'Năng lực của nền tảng' })).toBeInTheDocument();
    for (const audience of ['Quản trị nền tảng', 'Quản trị hiệp hội', 'Đại diện doanh nghiệp']) {
      expect(screen.getByRole('heading', { name: audience })).toBeInTheDocument();
    }

    await user.click(within(heroRegion()).getByRole('link', { name: 'Bắt đầu với BizConnect' }));
    expect(router.state.location.pathname).toBe('/register');
  });

  it('sends anonymous visitors to the login page', async () => {
    installIamServer();
    const { user, router } = renderApp('/');

    await user.click(
      within(await screen.findByRole('banner')).getByRole('link', { name: 'Đăng nhập' }),
    );

    expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('offers Business registration and directs association administrators to login', async () => {
    installIamServer();
    renderApp('/');
    await screen.findByRole('heading', { level: 1, name: /Kết nối doanh nghiệp/ });

    expect(screen.queryByRole('link', { name: /Đăng ký Hiệp hội/i })).not.toBeInTheDocument();
    const administratorLinks = screen.getAllByRole('link', { name: 'Đăng nhập quản trị hiệp hội' });
    expect(administratorLinks).toHaveLength(2);
    for (const link of administratorLinks) expect(link).toHaveAttribute('href', '/login');
    for (const link of screen.getAllByRole('link', { name: 'Đăng ký doanh nghiệp' })) {
      expect(link).toHaveAttribute('href', '/register');
    }
    expect(
      within(screen.getByRole('contentinfo')).getAllByRole('link', { name: /Đăng ký/ }),
    ).toHaveLength(1);
  });

  it('offers signed-in users the existing app entry instead of auth actions', async () => {
    installIamServer(signedInHandlers());
    const storage = createMemoryStore();
    persistedSession(storage);
    const { user, router } = renderApp('/', {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'BUSINESS_OWNER',
        scopeType: 'COMPANY',
        scopeId: '9a8b7c6d-0000-4000-8000-000000000003',
      },
    });

    const hero = heroRegion();
    const enter = await within(hero).findByRole('link', { name: 'Vào ứng dụng' });
    expect(within(hero).queryByRole('link', { name: 'Đăng nhập' })).not.toBeInTheDocument();

    await user.click(enter);

    // Routed by AppEntry from the IAM access context, not by the landing page.
    expect(
      await screen.findByRole('heading', { name: 'Trang chủ doanh nghiệp' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/business');
  });
});
