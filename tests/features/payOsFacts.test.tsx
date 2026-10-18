import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { PayOsFacts } from '@/features/payment/components/PayOsFacts';

it('shows the invoice and PayOS references separately with the actual provider times in Vietnam', async () => {
  render(
    <PayOsFacts
      invoice={{ invoiceNumber: 'INV-20261018-full-number', issuedAt: '2026-10-18T00:00:00Z' }}
      intent={{
        providerReference: '123456789',
        providerStatus: 'CANCELLED',
        providerAmountPaid: 0,
        expiresAt: '2026-10-19T00:00:00Z',
        providerDetails: {
          paymentLinkId: 'verified-link',
          createdAt: '2026-10-18T01:02:03Z',
          cancelledAt: '2026-10-18T02:03:04Z',
          transactions: [
            { reference: 'BANK-REF', amount: 1000, occurredAt: '2026-10-18T01:30:00Z' },
          ],
        },
      }}
    />,
  );
  await userEvent.click(screen.getByText('Thông tin đối chiếu PayOS'));
  expect(screen.getByText('INV-20261018-full-number')).toBeVisible();
  expect(screen.getByText('123456789')).toBeVisible();
  expect(screen.getByText(/08:02:03/)).toBeVisible();
  expect(screen.getByText(/09:03:04/)).toBeVisible();
  expect(screen.getByText(/BANK-REF/)).toBeVisible();
  expect(screen.queryByText('CANCELLED')).not.toBeInTheDocument();
});
it('does not invent provider creation or bank transfer times for a legacy attempt', async () => {
  render(<PayOsFacts intent={{ providerReference: '42' }} />);
  await userEvent.click(screen.getByText('Thông tin đối chiếu PayOS'));
  expect(screen.queryByText('Tạo link trên PayOS')).not.toBeInTheDocument();
  expect(screen.queryByText('Hủy trên PayOS')).not.toBeInTheDocument();
});
