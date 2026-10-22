import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  platformTenantPath: (path: string) => '/platform-tenant' + path,
}));

import { TenantStoragePanel } from '@/features/platform/components/TenantStoragePanel';

const tenant = '22222222-2222-4222-8222-222222222222';
afterEach(() => mock.request.mockReset());

const service = (name: string, status: string, extra: Record<string, unknown> = {}) => ({
  service: name,
  status,
  schemaVersion: null,
  latestVersion: null,
  failureCode: null,
  updatedAt: null,
  ...extra,
});

it('shows each service storage and retries only on request', async () => {
  let ensured = false;
  mock.request.mockImplementation(async (path: string, options?: { method?: string }) => {
    if (options?.method === 'POST') ensured = true;
    const company = ensured
      ? service('Company', 'READY', { schemaVersion: '1', latestVersion: '1' })
      : service('Company', 'FAILED', { failureCode: 'MIGRATION_FAILED' });
    return {
      tenantId: tenant,
      ready: ensured,
      services: [
        service('Community', 'READY', { schemaVersion: '16', latestVersion: '17' }),
        company,
        service('Ai', 'MISSING'),
        service('Notification', 'DISABLED'),
      ],
      path,
    };
  });
  const user = userEvent.setup();
  render(<TenantStoragePanel tenantId={tenant} />);
  const table = await screen.findByRole('table', { name: 'Trạng thái lưu trữ theo dịch vụ' });
  expect(within(table).getByText('Sự kiện và cộng đồng')).toBeInTheDocument();
  expect(within(table).getByText('16 (mới nhất 17)')).toBeInTheDocument();
  expect(within(table).getByText('Khởi tạo lỗi')).toBeInTheDocument();
  expect(within(table).getByText('MIGRATION_FAILED')).toBeInTheDocument();
  expect(within(table).getByText('Chưa khởi tạo')).toBeInTheDocument();
  expect(within(table).getByText('Không áp dụng')).toBeInTheDocument();
  // Reading the state never provisions.
  expect(mock.request.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(false);

  await user.click(screen.getByRole('button', { name: 'Thử khởi tạo lại' }));
  await waitFor(() =>
    expect(mock.request.mock.calls.find(([, o]) => o?.method === 'POST')?.[0]).toBe(
      `/platform-tenant/api/admin/tenants/${tenant}/storage/ensure`,
    ),
  );
  expect(
    await screen.findByText('Lưu trữ của hiệp hội đã sẵn sàng ở mọi dịch vụ.'),
  ).toBeInTheDocument();
});
