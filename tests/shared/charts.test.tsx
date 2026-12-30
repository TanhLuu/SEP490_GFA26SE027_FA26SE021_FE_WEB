import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test } from 'vitest';
import { lastMonths, percentChange } from '@/features/platformAdmin/model/overviewCharts';
import { OverviewMoney, OverviewFigure, OverviewTile } from '@/shared/ui/Overview';
import { moneyScale } from '@/shared/utils/formatMoney';

test('WEB-CHART-001 [N] the money panel names every part and the total, and offers the same numbers as a table', () => {
  render(
    <MemoryRouter>
      <OverviewMoney
        title="Đã thu tháng này"
        action={{ label: 'Xem hóa đơn', to: '/association/billing' }}
        caption="Doanh thu theo tháng"
        note="Chưa trừ khoản đã ghi nhận hoàn."
        delta={{ value: '+20% so với tháng trước', direction: 'up', good: true }}
        categories={['T11/26', 'T12/26']}
        series={[
          { key: 'm', label: 'Hội phí', values: [2_000_000, 3_000_000] },
          { key: 'e', label: 'Phí sự kiện', values: [500_000, 0] },
        ]}
        format={(value) => `${value}`}
      />
    </MemoryRouter>,
  );
  const panel = within(screen.getByRole('region', { name: 'Đã thu tháng này' }));
  expect(panel.getByRole('link', { name: 'Xem hóa đơn' })).toHaveAttribute(
    'href',
    '/association/billing',
  );
  expect(panel.getByText('3.000.000')).toBeInTheDocument();
  expect(panel.getByText('+20% so với tháng trước')).toBeInTheDocument();
  expect(
    panel.getByLabelText('T11/26: Hội phí 2000000, Phí sự kiện 500000, tổng 2500000'),
  ).toBeInTheDocument();
  fireEvent.click(panel.getByRole('button', { name: 'Xem dạng bảng' }));
  const rows = within(panel.getByRole('table', { name: 'Doanh thu theo tháng' })).getAllByRole(
    'row',
  );
  expect(rows[2]).toHaveTextContent('T12/2630000000' + '3000000');
});

test('WEB-CHART-002 [N] a figure sits in a named tile that links to its page', () => {
  render(
    <MemoryRouter>
      <OverviewTile
        title="Hội viên"
        action={{ label: 'Xem hội viên', to: '/association/memberships' }}
      >
        <OverviewFigure value="8" unit="đang hoạt động" hint="Không ai hết hạn trong 7 ngày tới" />
      </OverviewTile>
    </MemoryRouter>,
  );
  const tile = within(screen.getByRole('region', { name: 'Hội viên' }));
  expect(tile.getByRole('link', { name: 'Xem hội viên' })).toHaveAttribute(
    'href',
    '/association/memberships',
  );
  expect(tile.getByText('Không ai hết hạn trong 7 ngày tới')).toBeInTheDocument();
});

test('WEB-CHART-003 [N] overview helpers: six months, change against last month, one money unit per chart', () => {
  const months = lastMonths(new Date(2026, 1, 10));
  expect(months.map((m) => m.label)).toEqual([
    'T9/25',
    'T10/25',
    'T11/25',
    'T12/25',
    'T1/26',
    'T2/26',
  ]);
  expect(months[5]).toMatchObject({ from: '2026-02-01', to: '2026-02-28' });
  expect(percentChange(150, 100)).toEqual({
    value: '+50% so với tháng trước',
    direction: 'up',
    good: true,
  });
  expect(percentChange(50, 100)?.good).toBe(false);
  expect(percentChange(10, 0)).toBeNull();
  expect(moneyScale(1_104_000).show(612_000)).toBe('612');
  expect(moneyScale(1_104_000).label).toBe('nghìn đồng');
  expect(moneyScale(1_200_000_000).show(12_500_000)).toBe('12,5');
});
