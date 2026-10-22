import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api/httpClient', () => ({ apiRequest: mock.request }));
vi.mock('@/features/networking/components/MeasurementUnitPicker', () => ({
  MeasurementUnitPicker: () => <span>Đơn vị tính</span>,
}));
import {
  CompanyCatalog,
  CompanyBusinessPosts,
} from '@/features/networking/components/CompanyCatalog';
const item = {
  catalogItemId: 'item',
  companyId: 'company',
  kind: 'PRODUCT',
  name: 'Bao bì giấy',
  description: 'Tái chế',
  price: 12000,
  unitId: null,
  unitName: null,
  status: 'ACTIVE',
  version: 3,
};
const page = (items: unknown[]) => ({ items, page: 1, pageSize: 20, totalCount: items.length });
afterEach(() => vi.resetAllMocks());

it('creates an owner catalog entry without sending a made-up version or status', async () => {
  mock.request.mockResolvedValue(page([]));
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <CompanyCatalog companyId="company" owner />
    </MemoryRouter>,
  );
  await screen.findByText(
    'Chưa có sản phẩm hoặc dịch vụ. Thêm mục đầu tiên để giới thiệu doanh nghiệp.',
  );
  await user.click(screen.getByRole('button', { name: 'Thêm sản phẩm / dịch vụ' }));
  await user.type(screen.getByLabelText(/Tên sản phẩm \/ dịch vụ/), 'Bao bì giấy');
  await user.type(screen.getByLabelText('Giá tham khảo (₫, không bắt buộc)'), '12000');
  await user.click(screen.getByRole('button', { name: 'Lưu' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(mock.request.mock.calls.find((call) => call[1]?.method === 'POST')).toMatchObject([
    '/b2b-networking/api/companies/company/b2b/catalog',
    {
      body: { kind: 'PRODUCT', name: 'Bao bì giấy', price: 12000, description: null, unitId: null },
      replayOnUnauthorized: false,
    },
  ]);
});

it('hides an entry using its current version and then reloads persisted status', async () => {
  mock.request
    .mockResolvedValueOnce(page([item]))
    .mockResolvedValueOnce(undefined)
    .mockResolvedValue(page([{ ...item, status: 'HIDDEN', version: 4 }]));
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <CompanyCatalog companyId="company" owner />
    </MemoryRouter>,
  );
  await screen.findByText('Bao bì giấy');
  await user.click(screen.getByRole('button', { name: 'Ẩn' }));
  expect(await screen.findByText('Đã ẩn')).toBeInTheDocument();
  expect(mock.request.mock.calls[1]?.[1]).toMatchObject({
    method: 'PUT',
    body: { status: 'HIDDEN', expectedVersion: 3, name: item.name, price: 12000 },
  });
});

it('uses association-scoped read paths and filters company posts without owner controls', async () => {
  mock.request.mockResolvedValue(page([item]));
  const view = render(
    <MemoryRouter>
      <CompanyCatalog companyId="partner" tenantId="association" />
    </MemoryRouter>,
  );
  await screen.findByText('Bao bì giấy');
  expect(mock.request.mock.calls[0]?.[0]).toBe(
    '/b2b-networking/api/tenants/association/b2b/companies/partner/catalog',
  );
  expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ẩn' })).not.toBeInTheDocument();
  view.unmount();
  mock.request.mockResolvedValue(page([]));
  render(
    <MemoryRouter>
      <CompanyBusinessPosts companyId="partner" tenantId="association" />
    </MemoryRouter>,
  );
  await screen.findByText('Chưa có bài mua / bán.');
  expect(mock.request.mock.calls.at(-1)?.[1].query).toMatchObject({
    companyId: 'partner',
    page: 1,
    pageSize: 10,
  });
});
