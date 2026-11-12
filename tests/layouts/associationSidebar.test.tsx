import { useContext, type ReactNode } from 'react';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AssociationLayout } from '@/layouts/AssociationLayout';
import { MutationAvailability } from '@/core/permissions/mutationAvailabilityState';

const state = vi.hoisted(() => ({
  role: 'SYSTEM',
  permissions: [] as string[],
  status: 'ACTIVE',
}));

vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    account: { displayName: 'Quản trị Hiệp hội' },
    accessContext: { status: 'resolved', role: state.role, permissions: state.permissions },
  }),
  useAuthSession: () => ({ logout: vi.fn() }),
}));
vi.mock('@/features/tenant', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/tenant')>()),
  TenantColorScope: ({ children }: { children: ReactNode }) => children,
  useTenantId: () => 'association-a',
  useTenantHomeHref: () => '/association-site',
  useTenantDisplayName: () => 'Hiệp hội Doanh nghiệp Hòa Bình',
  useTenantLogoUrl: () => null,
  useAssociationAvailability: () => ({ data: { status: state.status } }),
}));
vi.mock('@/features/directory', () => ({
  DisplayNamesProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/features/notification', () => ({
  areaRootOf: () => '/association',
  useUnreadNotifications: () => 0,
  NotificationBell: () => <button aria-label="Thông báo">Thông báo</button>,
}));

beforeEach(() => {
  state.role = 'SYSTEM';
  state.permissions = [];
  state.status = 'ACTIVE';
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  Element.prototype.scrollIntoView = vi.fn();
});

function Page() {
  const blocked = useContext(MutationAvailability);
  return <p>{blocked ? 'Thao tác đang bị chặn' : 'Có thể thao tác'}</p>;
}

function mount(path = '/association/community/events') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AssociationLayout />}>
          <Route path="*" element={<Page />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

function capture(container: HTMLElement, name: string) {
  const directory = process.env.SIDEBAR_CAPTURE_DIRECTORY;
  if (!directory) return;
  mkdirSync(directory, { recursive: true });
  writeFileSync(
    join(directory, `association-${name}.html`),
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="style.css"><body>${container.innerHTML}</body></html>`,
  );
}

test('AA uses the shared admin sidebar and retains its identity, public link and notifications', () => {
  const { container } = mount();
  const sidebar = screen.getByRole('complementary', { name: 'Thanh bên Hiệp hội' });
  expect(sidebar).toHaveClass('admin-sidebar');
  const navigation = within(sidebar).getByRole('navigation', { name: 'Điều hướng Hiệp hội' });
  expect(within(navigation).getByRole('button', { name: 'Cộng đồng' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(within(navigation).getByRole('link', { name: 'Sự kiện' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(within(sidebar).getByText('Hiệp hội Doanh nghiệp Hòa Bình')).toBeInTheDocument();
  expect(within(sidebar).getByText(/Hiệp hội đang hoạt động/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Xem trang giới thiệu' })).toHaveAttribute(
    'href',
    '/association-site',
  );
  expect(screen.getAllByRole('button', { name: 'Thông báo' })).toHaveLength(2);
  capture(container, 'desktop');
});

test('AA can collapse the sidebar and expand it by opening a group, as SA does', () => {
  const { container } = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Thu gọn thanh bên' }));
  expect(screen.getByRole('button', { name: 'Mở rộng thanh bên' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  capture(container, 'collapsed');
  fireEvent.click(screen.getByRole('button', { name: 'Mở nhóm Cộng đồng' }));
  expect(screen.getByRole('button', { name: 'Thu gọn thanh bên' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(screen.getByRole('link', { name: 'Sự kiện' })).toHaveAttribute('aria-current', 'page');
});

test('AA mobile drawer blocks the page and closes on Escape', () => {
  const { container } = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
  expect(screen.getByRole('dialog', { name: 'Menu Hiệp hội' })).toHaveAttribute(
    'aria-modal',
    'true',
  );
  expect(screen.getByRole('main', { hidden: true }).parentElement).toHaveAttribute('inert');
  capture(container, 'mobile');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('main').parentElement).not.toHaveAttribute('inert');
});

test('staff still see only menu destinations permitted by their actual permissions', () => {
  state.role = 'CUSTOM';
  state.permissions = ['COMMUNITY_EVENT_READ', 'TENANT_SUPPORT_READ'];
  mount();
  const navigation = screen.getByRole('navigation', { name: 'Điều hướng Hiệp hội' });
  // Support has two entries for staff (send, follow); requests from companies stay with administrators.
  const support = within(navigation).queryByRole('button', { name: /Hỗ trợ/ });
  if (support && support.getAttribute('aria-expanded') === 'false') fireEvent.click(support);
  const links = within(navigation).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('href')).sort()).toEqual([
    '/association',
    '/association/community/events',
    '/association/support',
    '/association/support?tab=sent',
  ]);
});

test('suspension still blocks mutations while the support workspace remains available', () => {
  state.status = 'SUSPENDED';
  const view = mount();
  expect(screen.getByText('Thao tác đang bị chặn')).toBeInTheDocument();
  expect(screen.getByText(/Hiệp hội đang tạm đình chỉ/)).toBeInTheDocument();
  view.unmount();
  mount('/association/support');
  expect(screen.getByText('Có thể thao tác')).toBeInTheDocument();
});
