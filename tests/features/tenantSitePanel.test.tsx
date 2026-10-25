import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  platformTenantPath: (path: string) => '/platform-tenant' + path,
}));

import { TenantSitePanel } from '@/features/platform/components/TenantSitePanel';

const tenant = '22222222-2222-4222-8222-222222222222';
afterEach(() => mock.request.mockReset());

it('blocks duplicate saves and resets busy state after a failed subdomain request', async () => {
  let rejectSave!: (error: Error) => void;
  mock.request.mockImplementation((_path: string, options?: { method?: string }) =>
    options?.method === 'PUT'
      ? new Promise((_, reject) => {
          rejectSave = reject;
        })
      : Promise.resolve({ tenantId: tenant, tenantCode: 'HB-01', subdomain: null, version: 1 }),
  );
  const user = userEvent.setup();
  render(<TenantSitePanel tenantId={tenant} />);
  await user.type(await screen.findByLabelText(/Subdomain/), 'new-portal');
  const save = screen.getByRole('button', { name: 'Lưu subdomain' });
  await user.dblClick(save);
  expect(mock.request.mock.calls.filter(([, options]) => options?.method === 'PUT')).toHaveLength(
    1,
  );
  expect(save).toBeDisabled();
  expect(save).toHaveAttribute('aria-busy', 'true');
  expect(save.querySelector('.animate-spin')).toBeInTheDocument();
  await act(async () => rejectSave(new Error('Unavailable')));
  await waitFor(() => expect(save).toBeEnabled());
  expect(save).not.toHaveAttribute('aria-busy');
  expect(screen.getByLabelText(/Subdomain/)).toHaveValue('new-portal');
});

it('offers the short-name suggestion and saves it only when Super Admin confirms', async () => {
  mock.request.mockImplementation(
    async (_path: string, options?: { method?: string; body?: { subdomain: string } }) =>
      options?.method === 'PUT'
        ? { tenantId: tenant, tenantCode: 'HB-01', subdomain: options.body?.subdomain, version: 2 }
        : {
            tenantId: tenant,
            tenantCode: 'HB-01',
            subdomain: null,
            version: 1,
            shortName: 'HHDN Hòa Bình',
            suggestedSubdomain: 'hhdn-hoa-binh',
          },
  );
  const user = userEvent.setup();
  render(<TenantSitePanel tenantId={tenant} />);
  expect(await screen.findByText(/từ tên viết tắt “HHDN Hòa Bình”/)).toBeInTheDocument();
  expect(mock.request.mock.calls.some(([, o]) => o?.method === 'PUT')).toBe(false);
  await user.click(screen.getByRole('button', { name: 'Dùng gợi ý' }));
  expect(screen.getByLabelText(/Subdomain/)).toHaveValue('hhdn-hoa-binh');
  await user.click(screen.getByRole('button', { name: 'Lưu subdomain' }));
  await waitFor(() =>
    expect(mock.request.mock.calls.find(([, o]) => o?.method === 'PUT')?.[1]).toMatchObject({
      body: { subdomain: 'hhdn-hoa-binh', expectedVersion: 1 },
    }),
  );
  expect(await screen.findByText('Đã lưu subdomain.')).toBeInTheDocument();
});
