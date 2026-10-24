import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { TenantSitePanel } from '@/features/platform/components/TenantSitePanel';

const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  platformTenantPath: (path: string) => '/platform-tenant' + path,
}));

const site = {
  tenantId: 'tenant',
  tenantCode: 'TENANT',
  subdomain: null,
  version: 2,
  suggestedSubdomain: 'association',
  canManageSubdomain: true,
};
beforeEach(() => mock.request.mockReset());

it('locks subdomain assignment and suggestions until provisioning has completed', async () => {
  mock.request.mockResolvedValue({ ...site, canManageSubdomain: false });
  render(<TenantSitePanel tenantId="tenant" />);
  expect(await screen.findByText(/Chỉ được tạo và lưu subdomain/)).toBeInTheDocument();
  expect(screen.getByLabelText('Subdomain')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Lưu subdomain' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Dùng gợi ý' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Lưu subdomain' }));
  expect(mock.request.mock.calls.every(([, options]) => options.method !== 'PUT')).toBe(true);
});

it('enables assignment after backend confirms readiness and submits its version', async () => {
  mock.request.mockImplementation((_, options) =>
    Promise.resolve(
      options?.method === 'PUT' ? { ...site, subdomain: 'association', version: 3 } : site,
    ),
  );
  render(<TenantSitePanel tenantId="tenant" />);
  const suggestion = await screen.findByRole('button', { name: 'Dùng gợi ý' });
  expect(screen.getByLabelText('Subdomain')).toBeEnabled();
  fireEvent.click(suggestion);
  fireEvent.click(screen.getByRole('button', { name: 'Lưu subdomain' }));
  await waitFor(() =>
    expect(mock.request).toHaveBeenCalledWith(
      '/platform-tenant/api/admin/tenants/tenant/site',
      expect.objectContaining({
        method: 'PUT',
        body: { subdomain: 'association', expectedVersion: 2 },
      }),
    ),
  );
  expect(await screen.findByText('Đã lưu subdomain.')).toBeInTheDocument();
});

it('keeps assignment locked if an older response does not include the readiness flag', async () => {
  mock.request.mockResolvedValue({ ...site, canManageSubdomain: undefined });
  render(<TenantSitePanel tenantId="tenant" />);
  expect(await screen.findByLabelText('Subdomain')).toBeDisabled();
});
