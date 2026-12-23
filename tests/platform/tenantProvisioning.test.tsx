import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { platformApi } from '@/features/platform/api/platformApi';
import { tenantChangeApi } from '@/features/platform/api/tenantChangeApi';
import type { TenantDetail, TenantStatus } from '@/features/platform/model/contracts';
import { TenantDetailPage } from '@/features/platformAdmin/pages/TenantDetailPage';
import { TenantsPage } from '@/features/platformAdmin/pages/TenantsPage';

vi.mock('@/features/platformAdmin/components/TenantSitePanel', () => ({
  TenantSitePanel: () => <p>Association site</p>,
}));
vi.mock('@/features/platformAdmin/components/TenantChangeReview', () => ({
  TenantChangeQueue: () => null,
}));

const now = '2026-12-03T03:00:00Z';
const storage = {
  tenantId: 'tenant-a',
  ready: false,
  services: [{ service: 'Company', status: 'MISSING', failureCode: null }],
};

function tenant(status: TenantStatus, billingInvoiceId: string | null = null): TenantDetail {
  const activated = status === 'ACTIVE' || status === 'SUSPENDED';
  return {
    tenantId: 'tenant-a',
    tenantCode: 'A',
    legalName: 'Association A',
    status,
    createdAt: now,
    updatedAt: now,
    version: 1,
    provisionedAt: activated ? now : null,
    activatedAt: activated ? now : null,
    closedAt: null,
    profile: null,
    branding: null,
    sourceAssociationRegistrationId: null,
    statusHistory: [],
    currentSubscription: {
      subscriptionId: 'initial-term',
      planVersionId: 'plan-version',
      status: activated ? 'ACTIVE' : 'PENDING_PAYMENT',
      startsAt: now,
      endsAt: '2027-12-03T03:00:00Z',
      billingInvoiceId,
      createdAt: now,
      updatedAt: now,
      version: 1,
    },
  };
}

beforeEach(() => {
  vi.spyOn(tenantChangeApi, 'queue').mockResolvedValue([]);
  vi.spyOn(platformApi, 'tenantStorage').mockResolvedValue(storage);
  vi.spyOn(platformApi, 'ensureTenantStorage').mockResolvedValue({
    ...storage,
    ready: true,
    services: [{ service: 'Company', status: 'READY', failureCode: null }],
  });
  vi.spyOn(platformApi, 'completeProvisioning');
});

function mount(data: TenantDetail) {
  vi.spyOn(platformApi, 'adminTenant').mockResolvedValue(data);
  return render(
    <MemoryRouter initialEntries={['/admin/tenants/tenant-a']}>
      <Routes>
        <Route path="/admin/tenants/:tenantId" element={<TenantDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

test('unpaid pending associations cannot create storage or complete activation', async () => {
  mount(tenant('PENDING'));
  await screen.findByText('Chưa khởi tạo');
  expect(screen.queryByRole('button', { name: 'Thử khởi tạo lại' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Thử kích hoạt lại' })).not.toBeInTheDocument();
  expect(platformApi.ensureTenantStorage).not.toHaveBeenCalled();
  expect(platformApi.completeProvisioning).not.toHaveBeenCalled();
});

test('provisioning without verified payment cannot expose either write action', async () => {
  mount(tenant('PROVISIONING'));
  await screen.findByText('Chưa khởi tạo');
  expect(screen.queryByRole('button', { name: 'Thử khởi tạo lại' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Thử kích hoạt lại' })).not.toBeInTheDocument();
  expect(screen.queryByText(/Kỳ đầu đã được thanh toán/)).not.toBeInTheDocument();
});

test('verified initial payment is labelled as waiting for activation and allows storage retry', async () => {
  mount({
    ...tenant('PROVISIONING', 'verified-invoice'),
    onboarding: { step: 'ACTIVATION_DELAYED', reason: null, paidAt: '2026-12-03T03:00:00Z' },
  });
  expect(await screen.findByText(/Gói đã thanh toán – chờ kích hoạt/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Thử kích hoạt lại' })).toBeEnabled();
  await userEvent.click(await screen.findByRole('button', { name: 'Thử khởi tạo lại' }));
  await waitFor(() =>
    expect(platformApi.ensureTenantStorage).toHaveBeenCalledWith(
      'tenant-a',
      expect.any(AbortSignal),
    ),
  );
  expect(platformApi.completeProvisioning).not.toHaveBeenCalled();
});

test('association list distinguishes verified initial payment from unpaid subscriptions', async () => {
  const paid = tenant('PROVISIONING', 'verified-invoice');
  const unpaid = {
    ...tenant('PENDING'),
    tenantId: 'tenant-b',
    tenantCode: 'B',
    legalName: 'Association B',
  };
  vi.spyOn(platformApi, 'adminTenants').mockResolvedValue({
    items: [paid, unpaid],
    page: 1,
    pageSize: 20,
    totalCount: 2,
    totalPages: 1,
  });
  render(
    <MemoryRouter>
      <TenantsPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Đã thanh toán – chờ kích hoạt')).toBeVisible();
  expect(screen.getByText('Chờ thanh toán')).toBeVisible();
});

test.each(['ACTIVE', 'SUSPENDED'] as const)(
  'previously activated %s associations retain storage repair after their initial term',
  async (status) => {
    const data = tenant(status);
    data.currentSubscription = null;
    mount(data);
    expect(await screen.findByRole('button', { name: 'Thử khởi tạo lại' })).toBeEnabled();
  },
);

test('searches across pages and returns to page one on search and clear', async () => {
  const user = userEvent.setup();
  const list = vi
    .spyOn(platformApi, 'adminTenants')
    .mockImplementation(async ({ page, search }) => ({
      items:
        search === 'missing'
          ? []
          : [
              {
                ...tenant('ACTIVE'),
                legalName: search ? 'Hiệp hội Hòa Bình' : 'Association ' + page,
              },
            ],
      page,
      pageSize: 20,
      totalCount: search === 'missing' ? 0 : search ? 1 : 60,
      totalPages: search ? 1 : 3,
    }));
  render(
    <MemoryRouter>
      <TenantsPage />
    </MemoryRouter>,
  );
  await user.click(await screen.findByRole('button', { name: 'Trang sau' }));
  await screen.findByText('Association 2');
  const input = screen.getByPlaceholderText('Tên hoặc mã hiệp hội');
  await user.type(input, 'hoa binh');
  expect(await screen.findByText('Hiệp hội Hòa Bình', {}, { timeout: 3000 })).toBeVisible();
  expect(list.mock.lastCall?.[0]).toMatchObject({ page: 1, search: 'hoa binh' });
  await user.clear(input);
  expect(await screen.findByText('Association 1', {}, { timeout: 3000 })).toBeVisible();
  expect(screen.getByText('Trang 1/3')).toBeVisible();
  await user.type(input, 'missing');
  expect(
    await screen.findByText('Không tìm thấy hiệp hội phù hợp', {}, { timeout: 3000 }),
  ).toBeVisible();
  expect(screen.getByRole('navigation', { name: 'Phân trang' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
});
