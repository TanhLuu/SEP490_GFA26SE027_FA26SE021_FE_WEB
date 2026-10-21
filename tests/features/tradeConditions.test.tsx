import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { TradeConditions } from '@/features/networking/components/TradeConditions';

it('lists each compared trade term with its own status, apart from any score', () => {
  render(
    <TradeConditions
      conditions={[
        {
          code: 'PRICE',
          status: 'MET',
          detail: 'Giá chào 12.000 đ/thùng nằm trong ngân sách 15.000 đ/thùng.',
        },
        {
          code: 'QUANTITY',
          status: 'NOT_MET',
          detail: 'Bên bán có 500 thùng, ít hơn nhu cầu 1.000 thùng.',
        },
        { code: 'TIME', status: 'UNKNOWN', detail: 'Chưa đủ thông tin thời gian của hai bên.' },
      ]}
    />,
  );
  const list = screen.getByRole('list', { name: 'Đối chiếu điều kiện giao dịch' });
  const [price, quantity, location, ...rest] = within(list).getAllByRole('listitem');
  expect(rest).toHaveLength(0);
  if (!price || !quantity || !location) throw new Error('missing rows');
  expect(within(price).getByText('Giá')).toBeVisible();
  expect(within(price).getByText('Đáp ứng')).toBeVisible();
  expect(within(quantity).getByText('Không đáp ứng')).toBeVisible();
  // Missing data is never shown as a failed term.
  expect(within(location).getByText('Chưa đủ thông tin')).toBeVisible();
  expect(screen.queryByText(/%/)).toBeNull();
});

it('renders nothing without comparable terms', () => {
  const { container } = render(<TradeConditions conditions={null} />);
  expect(container).toBeEmptyDOMElement();
});
