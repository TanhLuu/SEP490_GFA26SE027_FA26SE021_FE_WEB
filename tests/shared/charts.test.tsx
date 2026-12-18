import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test } from 'vitest';
import { lastMonths, percentChange } from '@/features/platformAdmin/model/overviewCharts';
import { StackedColumnChart, StatTile } from '@/shared/ui';
import { formatCompactMoney } from '@/shared/utils/formatMoney';

test('WEB-CHART-001 [N] stacked columns name every part and the total, and offer the same numbers as a table', () => {
  render(
    <StackedColumnChart
      caption="Doanh thu theo tháng"
      categories={['T11/26', 'T12/26']}
      series={[
        { key: 'm', label: 'Hội phí', values: [2_000_000, 3_000_000] },
        { key: 'e', label: 'Phí sự kiện', values: [500_000, 0] },
      ]}
      format={(value) => `${value}`}
    />,
  );
  expect(
    screen.getByLabelText('T11/26: Hội phí 2000000, Phí sự kiện 500000, tổng 2500000'),
  ).toBeInTheDocument();
  const table = screen.getByRole('table', { name: 'Doanh thu theo tháng' });
  const rows = within(table).getAllByRole('row');
  expect(rows[2]).toHaveTextContent('T12/2630000000' + '3000000');
  // Two series: a legend names them.
  expect(screen.getAllByText('Phí sự kiện').length).toBeGreaterThan(0);
});

test('WEB-CHART-002 [N] a tile links to its page and says its change in words', () => {
  render(
    <MemoryRouter>
      <StatTile
        label="Đã thu tháng này"
        value="12,5 tr ₫"
        delta={{ value: '+25% so với tháng trước', direction: 'up', good: true }}
        to="/association/billing"
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: /Đã thu tháng này/ })).toHaveAttribute(
    'href',
    '/association/billing',
  );
  expect(screen.getByText('+25% so với tháng trước')).toBeInTheDocument();
});

test('WEB-CHART-003 [N] overview helpers: six months, change against last month, short money', () => {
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
  expect(formatCompactMoney(12_500_000)).toBe('12,5 tr');
  expect(formatCompactMoney(1_200_000_000)).toBe('1,2 tỷ');
});
