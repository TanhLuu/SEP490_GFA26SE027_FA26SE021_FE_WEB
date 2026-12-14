import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { PromotionsPanel } from '@/features/membership/pages/PromotionsPage';

const api = vi.hoisted(() => ({ list: vi.fn(), promotions: vi.fn() }));
vi.mock('@/features/membership/api/membershipApi', () => ({ packageApi: api }));
vi.mock('@/core/auth', () => ({
  useAuth: () => ({ accessContext: { status: 'resolved', scopeId: 't1' } }),
}));

const promotion = (i: number) => ({
  promotion: {
    promotionId: `p${i}`,
    packageId: 'g1',
    name: `Ưu đãi ${i}`,
    discountType: 'PERCENT',
    discountValue: 10,
    appliesToNewPurchase: true,
    appliesToRenewal: false,
    startsAt: '2026-12-01T00:00:00Z',
    endsAt: '2026-12-31T00:00:00Z',
  },
  state: 'RUNNING',
  redemptions: 0,
});

beforeEach(() => {
  api.list.mockResolvedValue({ items: [{ packageId: 'g1', name: 'Tiêu chuẩn' }], total: 1 });
  api.promotions.mockImplementation((_tenant: string, query: { page: number }) =>
    Promise.resolve({
      items: Array.from({ length: query.page === 1 ? 20 : 5 }, (_, i) =>
        promotion((query.page - 1) * 20 + i),
      ),
      page: query.page,
      pageSize: 20,
      total: 25,
    }),
  );
});

test('WEB-PROMOTION-LIST-01 opens on running and scheduled promotions, one page at a time', async () => {
  render(<PromotionsPanel />);

  expect(await screen.findByText('Ưu đãi 0')).toBeInTheDocument();
  expect(api.promotions).toHaveBeenLastCalledWith(
    't1',
    { packageId: null, status: 'CURRENT', search: null, page: 1, pageSize: 20 },
    expect.anything(),
  );
  expect(screen.getByText('25 bản ghi')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /Trang sau/ }));
  expect(await screen.findByText('Ưu đãi 24')).toBeInTheDocument();
});

test('WEB-PROMOTION-LIST-02 status and name filters go to the server and start from page 1', async () => {
  render(<PromotionsPanel />);
  await screen.findByText('Ưu đãi 0');
  fireEvent.click(screen.getByRole('button', { name: /Trang sau/ }));
  await screen.findByText('Ưu đãi 24');

  fireEvent.click(screen.getByRole('button', { name: 'Đã kết thúc' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm khuyến mãi' }), {
    target: { value: ' Tết ' },
  });

  await waitFor(() =>
    expect(api.promotions).toHaveBeenLastCalledWith(
      't1',
      { packageId: null, status: 'ENDED', search: 'Tết', page: 1, pageSize: 20 },
      expect.anything(),
    ),
  );
});
