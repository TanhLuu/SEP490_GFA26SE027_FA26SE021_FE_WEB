import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { SuperAdminShell } from '@/layouts/SuperAdminLayout/SuperAdminShell';
import { ApplicationShell } from '@/layouts/ApplicationShell';

vi.mock('@/core/auth', () => ({
  useAuth: () => ({ account: { displayName: 'SA' } }),
  useAuthSession: () => ({ logout: vi.fn() }),
}));
vi.mock('@/features/tenant', () => ({ useTenantHomeHref: () => '/' }));
vi.mock('@/features/directory', () => ({
  DisplayNamesProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/features/notification', () => ({
  areaRootOf: () => '/admin',
  useUnreadNotifications: () => 0,
  NotificationBell: () => null,
}));
const navigation = [
  {
    label: 'Tổng quan',
    icon: 'layout' as const,
    items: [{ to: '/admin', label: 'Tổng quan', end: true }],
  },
  {
    label: 'Hiệp hội',
    icon: 'association' as const,
    category: 'Vận hành',
    items: [
      { to: '/admin/tenants', label: 'Danh sách hiệp hội' },
      { to: '/admin/verifications', label: 'Hồ sơ pháp lý' },
    ],
  },
  {
    label: 'Doanh nghiệp',
    icon: 'business' as const,
    category: 'Vận hành',
    items: [{ to: '/admin/companies', label: 'Doanh nghiệp' }],
  },
  {
    label: 'Tài chính',
    icon: 'payments' as const,
    category: 'Gói & tài chính',
    items: [{ to: '/admin/finance/invoices', label: 'Hóa đơn & thanh toán' }],
  },
  {
    label: 'Danh mục hệ thống',
    icon: 'platform' as const,
    category: 'Quản trị & thiết lập',
    items: [
      { to: '/admin/industries', label: 'Ngành nghề' },
      { to: '/admin/product-categories', label: 'Danh mục sản phẩm' },
    ],
  },
  {
    label: 'Quản trị AI',
    icon: 'ai' as const,
    category: 'Quản trị & thiết lập',
    items: [{ to: '/admin/ai/providers', label: 'Quản trị AI', activePaths: ['/admin/ai/models'] }],
  },
];
beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  Element.prototype.scrollIntoView = vi.fn();
});
function mount(path = '/admin/product-categories') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<SuperAdminShell areaLabel="Quản trị nền tảng" navigation={navigation} />}>
          <Route path="*" element={<h1>Danh mục sản phẩm</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}
function capture(container: HTMLElement, name: string) {
  const target = process.env.SIDEBAR_CAPTURE_DIRECTORY;
  if (!target) return;
  mkdirSync(target, { recursive: true });
  writeFileSync(
    join(target, `${name}.html`),
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="style.css"><body class="sa-theme-active">${container.innerHTML}</body></html>`,
  );
}
test('admin sidebar preserves nested active links and group disclosure', () => {
  const { container } = mount();
  const nav = screen.getByRole('navigation', { name: 'Điều hướng Quản trị nền tảng' });
  expect(within(nav).getByRole('link', { name: 'Danh mục sản phẩm' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const group = within(nav).getByRole('button', { name: 'Danh mục hệ thống' });
  expect(group).toHaveAttribute('aria-expanded', 'true');
  capture(container, 'desktop');
  fireEvent.click(group);
  expect(group).toHaveAttribute('aria-expanded', 'false');
  expect(within(nav).queryByRole('link', { name: 'Danh mục sản phẩm' })).not.toBeInTheDocument();
});
test('desktop collapse keeps accessible names and expands when opening a group', () => {
  const { container } = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Thu gọn thanh bên' }));
  expect(screen.getByRole('button', { name: 'Mở rộng thanh bên' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  expect(screen.getByRole('link', { name: 'Tài chính' })).toHaveAttribute('title', 'Tài chính');
  capture(container, 'collapsed');
  fireEvent.click(screen.getByRole('button', { name: 'Mở nhóm Hiệp hội' }));
  expect(screen.getByRole('button', { name: 'Thu gọn thanh bên' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(screen.getByRole('link', { name: 'Hồ sơ pháp lý' })).toBeInTheDocument();
});
test('mobile drawer opens, closes on Escape and releases the page', () => {
  const { container } = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
  const drawer = screen.getByRole('dialog', { name: 'Menu Quản trị nền tảng' });
  expect(drawer).toHaveAttribute('aria-modal', 'true');
  expect(screen.getByRole('main', { hidden: true }).parentElement).toHaveAttribute('inert');
  capture(container, 'mobile');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Mở menu' })).toHaveAttribute('aria-expanded', 'false');
});
test('alias route selects its existing menu item', () => {
  mount('/admin/ai/models');
  // The breadcrumb links to the same page; only the menu item is checked here.
  const menu = screen.getByRole('navigation', { name: /^Điều hướng/ });
  expect(within(menu).getByRole('link', { name: 'Quản trị AI' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});
test('association sidebar retains its default brand presentation and navigation', () => {
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <ApplicationShell tone="brand" areaLabel="Hiệp hội" navigation={navigation} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('complementary', { name: 'Thanh bên Hiệp hội' })).toHaveClass(
    'application-sidebar',
  );
  expect(screen.getByRole('navigation', { name: 'Điều hướng Hiệp hội' })).toBeInTheDocument();
});
