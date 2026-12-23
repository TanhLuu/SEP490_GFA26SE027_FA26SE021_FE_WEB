import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { expect, test, vi } from 'vitest';
import { InvoiceTable } from '@/features/payment/components/InvoiceTable';

vi.mock('@/features/directory', () => ({ EntityName: () => <span>Company A</span> }));

function Location() {
  return <output aria-label="Location">{useLocation().pathname}</output>;
}

test('AA invoice rows open details from the amount and use a compact accessible chevron', async () => {
  render(
    <MemoryRouter initialEntries={['/association/billing/invoices']}>
      <InvoiceTable
        invoices={[
          {
            invoiceId: 'invoice-a',
            invoiceNumber: 'INV-A',
            sourceType: 'EVENT_FEE',
            totalAmount: 2000,
            paidAmount: 0,
            status: 'VOID',
          },
        ]}
        detailHref={(id) => `/association/billing/invoices/${id}`}
      />
      <Location />
    </MemoryRouter>,
  );
  expect(screen.queryByText('Xem chi tiết')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Xem hóa đơn INV-A' })).toHaveAttribute(
    'href',
    '/association/billing/invoices/invoice-a',
  );
  await userEvent.click(screen.getByText('2.000 đ'));
  expect(screen.getByLabelText('Location')).toHaveTextContent(
    '/association/billing/invoices/invoice-a',
  );
});

test('a collected event fee shows the external refund recorded by the association', () => {
  render(
    <MemoryRouter>
      <InvoiceTable
        invoices={[
          {
            invoiceId: 'invoice-b',
            invoiceNumber: 'INV-B',
            sourceType: 'EVENT_FEE',
            totalAmount: 150000,
            paidAmount: 150000,
            status: 'PAID',
            externalRefund: { amount: 150000, refundedOn: '2026-11-26', note: null },
          },
        ]}
        detailHref={(id) => `/association/billing/invoices/${id}`}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText(/Đã hoàn ngoài hệ thống ngày/)).toBeVisible();
});
