import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import type { PromotionView } from '@/features/membership/model/promotionContracts';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const assoc = `/company-membership/api/association/tenants/${tenant}`;
const admin = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
} as const;
const gold = { packageId: 'gold', name: 'Gói Vàng', price: 1_000_000, billingCycle: 'YEARLY' };
const running: PromotionView = {
  promotion: {
    promotionId: 'running',
    tenantId: tenant,
    packageId: 'gold',
    name: 'Ưu đãi tháng 11',
    discountType: 'PERCENT',
    discountValue: 20,
    maxDiscountAmount: 150_000,
    appliesToNewPurchase: true,
    appliesToRenewal: false,
    startsAt: '2026-11-01T00:00:00Z',
    endsAt: '2026-11-30T16:59:59Z',
    redemptionLimit: 50,
    endedAt: null,
  },
  state: 'RUNNING',
  redemptions: 3,
};

function page(promotions: () => PromotionView[]) {
  const server = installIamServer({
    ...signedInHandlers(),
    [`GET ${assoc}/membership-packages`]: () => ({
      status: 200,
      body: { items: [gold], page: 1, pageSize: 100, total: 1 },
    }),
    [`GET ${assoc}/membership-promotions`]: () => ({ status: 200, body: promotions() }),
  });
  const storage = createMemoryStore();
  persistedSession(storage);
  return {
    ...renderApp('/association/membership-promotions', { storage, accessContext: admin }),
    server,
  };
}

it('lists package promotions in words and ends a running one early', async () => {
  let current = [running];
  const { user, server } = page(() => current);
  server.on(`POST ${assoc}/membership-promotions/running/end`, () => {
    current = [
      {
        ...running,
        state: 'ENDED',
        promotion: { ...running.promotion, endedAt: '2026-11-10T00:00:00Z' },
      },
    ];
    return { status: 200, body: current[0] };
  });
  const row = (await screen.findByText('Ưu đãi tháng 11')).closest('tr') as HTMLElement;
  expect(row).toHaveTextContent('Gói Vàng');
  expect(row).toHaveTextContent('Giảm 20% (tối đa 150.000 đ)');
  expect(row).toHaveTextContent('Mua mới');
  expect(row).not.toHaveTextContent('Gia hạn');
  expect(row).toHaveTextContent('3/50');
  expect(row).toHaveTextContent('Đang áp dụng');
  await user.click(within(row).getByRole('button', { name: 'Kết thúc sớm' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Kết thúc' }));
  expect(await screen.findByText('Đã kết thúc khuyến mãi Ưu đãi tháng 11.')).toBeInTheDocument();
  expect(server.callsTo(`POST ${assoc}/membership-promotions/running/end`)).toHaveLength(1);
  await waitFor(() =>
    expect(screen.getByText('Ưu đãi tháng 11').closest('tr')).toHaveTextContent('Đã kết thúc'),
  );
});

it('creates a percent promotion with a ceiling, purchase kinds, end of day and a use limit', async () => {
  const { user, server } = page(() => []);
  server.on(`POST ${assoc}/membership-promotions`, () => ({ status: 201, body: running }));
  expect(await screen.findByText('Chưa có khuyến mãi nào.')).toBeInTheDocument();
  const open = screen.getByRole('button', { name: 'Tạo khuyến mãi' });
  await waitFor(() => expect(open).toBeEnabled());
  await user.click(open);
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText(/Tên khuyến mãi/), 'Ưu đãi tháng 11');
  await user.type(within(dialog).getByLabelText(/Mức giảm \(%\)/), '20');
  await user.type(within(dialog).getByLabelText(/Giảm tối đa/), '150000');
  expect(within(dialog).getByText('850.000 đ')).toBeInTheDocument();
  await user.click(within(dialog).getByLabelText(/Gia hạn/));
  fireEvent.change(within(dialog).getByLabelText(/Kết thúc/), { target: { value: '2099-11-30' } });
  await user.type(within(dialog).getByLabelText(/Giới hạn lượt/), '50');
  await user.click(within(dialog).getByRole('button', { name: 'Tạo khuyến mãi' }));
  expect(await screen.findByText('Đã tạo khuyến mãi Ưu đãi tháng 11.')).toBeInTheDocument();
  expect(server.callsTo(`POST ${assoc}/membership-promotions`)[0]?.body).toEqual({
    packageId: 'gold',
    name: 'Ưu đãi tháng 11',
    discountType: 'PERCENT',
    discountValue: 20,
    maxDiscountAmount: 150000,
    appliesToNewPurchase: true,
    appliesToRenewal: false,
    startsAt: null,
    endsAt: new Date('2099-11-30T23:59:59').toISOString(),
    redemptionLimit: 50,
  });
});

it('explains why an overlapping period is refused and keeps the form', async () => {
  const { user, server } = page(() => []);
  server.on(`POST ${assoc}/membership-promotions`, () => ({
    status: 409,
    body: { code: 'PROMOTION_PERIOD_OVERLAP' },
  }));
  const open = await screen.findByRole('button', { name: 'Tạo khuyến mãi' });
  await waitFor(() => expect(open).toBeEnabled());
  await user.click(open);
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText(/Tên khuyến mãi/), 'Trùng');
  await user.type(within(dialog).getByLabelText(/Mức giảm \(%\)/), '10');
  fireEvent.change(within(dialog).getByLabelText(/Kết thúc/), { target: { value: '2099-11-30' } });
  await user.click(within(dialog).getByRole('button', { name: 'Tạo khuyến mãi' }));
  expect(await within(dialog).findByText(/Mỗi gói chỉ chạy một khuyến mãi/)).toBeInTheDocument();
  expect(within(dialog).getByLabelText(/Tên khuyến mãi/)).toHaveValue('Trùng');
});

it('keeps packages and promotions on one page and opens old promotion links on its tab', async () => {
  const { user, router, server } = page(() => []);
  server.on(`GET /company-membership/api/membership-benefit-definitions`, () => ({
    status: 200,
    body: [],
  }));
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/association/membership-packages'),
  );
  expect(router.state.location.search).toBe('?tab=promotions');
  expect(await screen.findByRole('tab', { name: /^Chương trình khuyến mãi/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(screen.getByRole('link', { name: 'Gói hội viên' })).toHaveAttribute(
    'href',
    '/association/membership-packages',
  );
  expect(screen.queryByText('Tổ chức')).not.toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: /^Gói hội viên/ }));
  expect(router.state.location.search).toBe('');
  expect((await screen.findAllByText('Gói Vàng')).length).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: /Thêm gói hội viên/ })).toBeInTheDocument();
});

it.each([1000, 500000, 50000000])(
  'creates a membership package with price %s and closes its popup only after saving',
  async (price) => {
    const { user, server } = page(() => []);
    server.on('GET /company-membership/api/membership-benefit-definitions', () => ({
      status: 200,
      body: [],
    }));
    let packages = [gold];
    server.on(`GET ${assoc}/membership-packages`, () => ({
      status: 200,
      body: { items: packages, total: packages.length },
    }));
    server.on(`POST ${assoc}/membership-packages`, () => {
      const created = {
        packageId: 'silver',
        name: 'Gói Bạc',
        price,
        billingCycle: 'MONTHLY',
      };
      packages = [...packages, created];
      return { status: 201, body: created };
    });
    await user.click(await screen.findByRole('tab', { name: /^Gói hội viên/ }));
    const add = await screen.findByRole('button', { name: /Thêm gói hội viên/ });
    await waitFor(() => expect(add).toBeEnabled());
    await user.click(add);
    const dialog = screen.getByRole('dialog', { name: 'Tạo gói hội viên mới' });
    await user.type(within(dialog).getByLabelText(/^Mã/), 'SILVER');
    await user.type(within(dialog).getByLabelText(/^Tên/), 'Gói Bạc');
    await user.type(within(dialog).getByLabelText(/^Phí hội viên mỗi kỳ/), String(price));
    await user.click(within(dialog).getByRole('button', { name: /Theo tháng/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Tạo gói hội viên' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect((await screen.findAllByText('Gói Bạc')).length).toBeGreaterThan(0);
    expect(server.callsTo(`POST ${assoc}/membership-packages`)[0]?.body).toMatchObject({
      code: 'SILVER',
      name: 'Gói Bạc',
      price,
      billingCycle: 'MONTHLY',
      benefitLimits: [],
    });
    await user.click(add);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(add).toHaveFocus();
  },
);

it('keeps an edited annual package and its server error inside the popup', async () => {
  const { user, server } = page(() => []);
  server.on('GET /company-membership/api/membership-benefit-definitions', () => ({
    status: 200,
    body: [],
  }));
  server.on(`GET ${assoc}/membership-packages`, () => ({
    status: 200,
    body: { items: [{ ...gold, code: 'GOLD', status: 'ACTIVE' }], total: 1 },
  }));
  server.on(`PUT ${assoc}/membership-packages/gold`, () => ({
    status: 422,
    body: { code: 'INVALID_PACKAGE_PRICE' },
  }));
  await user.click(await screen.findByRole('tab', { name: /^Gói hội viên/ }));
  const edit = await screen.findByRole('button', { name: 'Sửa gói' });
  await waitFor(() => expect(edit).toBeEnabled());
  await user.click(edit);
  const dialog = screen.getByRole('dialog', { name: 'Sửa gói hội viên: Gói Vàng' });
  const name = within(dialog).getByLabelText(/^Tên/);
  await user.clear(name);
  await user.type(name, 'Gói Vàng mới');
  expect(within(dialog).getByRole('button', { name: /Theo năm/ })).toBeDisabled();
  expect(within(dialog).getByRole('button', { name: /Theo tháng/ })).toBeDisabled();
  await user.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }));
  expect(
    await within(dialog).findByText('Giá gói phải là số nguyên từ 1.000 đến 50.000.000 đồng.'),
  ).toBeInTheDocument();
  expect(name).toHaveValue('Gói Vàng mới');
  await user.click(within(dialog).getByRole('button', { name: 'Tải lại dữ liệu' }));
  await waitFor(() =>
    expect(
      within(dialog).queryByText('Giá gói phải là số nguyên từ 1.000 đến 50.000.000 đồng.'),
    ).not.toBeInTheDocument(),
  );
  expect(name).toHaveValue('Gói Vàng mới');
  await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(server.callsTo(`PUT ${assoc}/membership-packages/gold`)).toHaveLength(1);
});

it.each([0.01, 999, 500001.25, 50000001])(
  'blocks an unpayable package price %s before calling the API',
  async (price) => {
    const { user, server } = page(() => []);
    server.on('GET /company-membership/api/membership-benefit-definitions', () => ({
      status: 200,
      body: [],
    }));
    await user.click(await screen.findByRole('tab', { name: /^Gói hội viên/ }));
    const add = await screen.findByRole('button', { name: /Thêm gói hội viên/ });
    await waitFor(() => expect(add).toBeEnabled());
    await user.click(add);
    const dialog = screen.getByRole('dialog', { name: 'Tạo gói hội viên mới' });
    await user.type(within(dialog).getByLabelText(/^Mã/), 'TEST');
    await user.type(within(dialog).getByLabelText(/^Tên/), 'Gói thử');
    await user.type(within(dialog).getByLabelText(/^Phí hội viên mỗi kỳ/), String(price));
    await user.click(within(dialog).getByRole('button', { name: 'Tạo gói hội viên' }));
    expect(
      await within(dialog).findByText('Giá gói phải là số nguyên từ 1.000 đến 50.000.000 đồng.'),
    ).toBeInTheDocument();
    expect(server.callsTo(`POST ${assoc}/membership-packages`)).toHaveLength(0);
  },
);
